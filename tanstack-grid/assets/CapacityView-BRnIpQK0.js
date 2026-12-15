var e=`import { Box, Button, Card, CardContent, Chip, Slider, Stack, Typography } from "@mui/material";
import { useCallback, useMemo, useState, type JSX } from "react";

import {
    colorScale,
    createGridColumnHelper,
    csCZ,
    enUS,
    Grid,
    numberColumn,
    textColumn,
    useGridApiRef,
    valueRange,
    type ConditionalFormatRule,
    type GridCellParams,
    type GridColumnDef,
} from "../../../../../index";
import { Choices, LabeledControl, ValueRow } from "../../../../shell/controls";
import {
    averageRow,
    capacityRows,
    fieldWeek,
    isoWeek,
    weekField,
    weekStart,
    WEEKS,
    type CapacityRow,
} from "./capacity";
import type { OpsText } from "./text";

export interface Thresholds {
    readonly warning: number;
    readonly critical: number;
}

const VOLUMES = [
    { value: -10, label: "-10%" },
    { value: 0, label: "0%" },
    { value: 10, label: "+10%" },
    { value: 20, label: "+20%" },
];
const FEATURES = { pagination: false, selectionColumn: false } as const;
const PINNING = { start: ["warehouse"], end: ["peak", "weeksCritical"] };
const CELLS = { fillHandle: false } as const;
const STATUS_BAR = { panels: [{ panel: "aggregation", align: "right" }] } as const;
const CHARTS = { dock: "docked" } as const;
const rowId = (r: CapacityRow) => r.id;
const col = createGridColumnHelper<CapacityRow>();

function capacityColumns(t: OpsText, critical: number): GridColumnDef<CapacityRow>[] {
    const week = (i: number) =>
        numberColumn<CapacityRow>((r) => r.weeks[i], {
            id: weekField(i + 1),
            header: t.capacity.week(i + 1),
            size: 64,
            format: { style: "unit", unit: "percent", maximumFractionDigits: 0 },
            enableGrouping: false,
        });
    const quarters = [0, 1, 2, 3].map((q) =>
        col.group({
            id: \`q\${q + 1}\`,
            header: t.capacity.quarter(q + 1),
            columns: Array.from({ length: 13 }, (_, i) => week(q * 13 + i)),
        }),
    );
    return [
        textColumn<CapacityRow>("warehouse", { header: t.col.warehouse, size: 130 }),
        textColumn<CapacityRow>("region", { header: t.col.region, size: 120 }),
        numberColumn<CapacityRow>("pallets", {
            header: t.capacity.capacity,
            size: 110,
        }),
        ...(quarters as GridColumnDef<CapacityRow>[]),
        numberColumn<CapacityRow>("peak", {
            header: t.capacity.peak,
            size: 90,
            format: { style: "unit", unit: "percent", maximumFractionDigits: 0 },
        }),
        numberColumn<CapacityRow>((r) => r.weeks.filter((v) => v >= critical).length, {
            id: "weeksCritical",
            header: t.capacity.weeksCritical,
            size: 120,
        }),
    ];
}

const WEEK_IDS = Array.from({ length: WEEKS }, (_, i) => weekField(i + 1));

function formats({ warning, critical }: Thresholds): ConditionalFormatRule<CapacityRow>[] {
    // The warning threshold sits at the middle color, so green turns amber there.
    return [
        {
            columns: WEEK_IDS,
            style: colorScale({
                min: 2 * warning - critical,
                max: critical,
                colors: ["success", "warning", "error"],
                opacity: 40,
            }),
        },
        {
            columns: [...WEEK_IDS, "peak"],
            when: valueRange({ min: critical }),
            className: "ops-critical",
        },
    ];
}

interface Picked {
    readonly row: CapacityRow;
    readonly week: number;
}

export function CapacityView({
    t,
    language,
    thresholds,
    onThresholds,
    volume,
    onVolume,
    onOpenShipments,
}: {
    t: OpsText;
    language: "en" | "cs";
    thresholds: Thresholds;
    onThresholds: (next: Thresholds) => void;
    volume: number;
    onVolume: (next: number) => void;
    onOpenShipments: (warehouse: string) => void;
}): JSX.Element {
    const apiRef = useGridApiRef<CapacityRow>();
    const tag = language === "cs" ? "cs-CZ" : "en-US";
    const rows = useMemo(() => capacityRows(volume), [volume]);
    // The network's average week sits under the warehouses, colored by the same scale.
    const average = useMemo(() => averageRow(rows, t.capacity.average), [rows, t]);
    const pinned = useMemo(() => ({ bottom: [average] }), [average]);
    const columns = useMemo(
        () => capacityColumns(t, thresholds.critical),
        [t, thresholds.critical],
    );
    const rules = useMemo(() => formats(thresholds), [thresholds]);
    const [now] = useState(() => new Date());
    const thisWeek = weekField(isoWeek(now));
    const cellClass = useCallback(
        (p: GridCellParams<CapacityRow>) => (p.field === thisWeek ? "ops-now" : undefined),
        [thisWeek],
    );
    const [picked, setPicked] = useState<Picked | null>(null);
    const onCells = useCallback(() => {
        const cells = apiRef.current?.getSelectedCellsAsArray() ?? [];
        const last = cells.at(-1);
        const week = last ? fieldWeek(last.field) : null;
        const row = last
            ? last.id === average.id
                ? average
                : rows.find((r) => r.id === last.id)
            : undefined;
        setPicked(row && week !== null ? { row, week } : null);
    }, [apiRef, rows, average]);

    const n = new Intl.NumberFormat(tag);
    const date = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short" });
    const level = (v: number) =>
        v >= thresholds.critical
            ? { label: t.capacity.criticalChip, color: "error" as const }
            : v >= thresholds.warning
              ? { label: t.capacity.warningChip, color: "warning" as const }
              : { label: t.capacity.ok, color: "success" as const };

    return (
        <Stack sx={{ flex: 1, minHeight: 0, gap: 1.5 }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ flexWrap: "wrap", gap: 3, alignItems: "center" }}
            >
                <LabeledControl label={t.capacity.thresholds} id="ops-thresholds">
                    {() => (
                        <Slider
                            sx={{ width: 220 }}
                            getAriaLabel={(i) =>
                                i === 0 ? t.capacity.warning : t.capacity.critical
                            }
                            value={[thresholds.warning, thresholds.critical]}
                            min={50}
                            max={110}
                            step={1}
                            disableSwap
                            valueLabelDisplay="auto"
                            valueLabelFormat={(v) => \`\${v}%\`}
                            onChange={(_, v) => {
                                const [warning, critical] = v as number[];
                                if (warning < critical) onThresholds({ warning, critical });
                            }}
                        />
                    )}
                </LabeledControl>
                <ValueRow label={t.capacity.warning} value={\`\${thresholds.warning}%\`} />
                <ValueRow label={t.capacity.critical} value={\`\${thresholds.critical}%\`} />
                <Choices
                    label={t.capacity.volume}
                    value={volume}
                    options={VOLUMES}
                    onChange={onVolume}
                />
            </Stack>
            <Box sx={{ flex: 1, minHeight: 240, display: "flex", flexDirection: "column" }}>
                <Grid<CapacityRow>
                    data={rows}
                    pinnedRows={pinned}
                    columns={columns}
                    getRowId={rowId}
                    apiRef={apiRef}
                    locale={language === "cs" ? csCZ : enUS}
                    aria-label={t.grid.capacity}
                    features={FEATURES}
                    height="100%"
                    density="compact"
                    initialColumnPinning={PINNING}
                    conditionalFormatting={rules}
                    getCellClassName={cellClass}
                    cellSelection={CELLS}
                    statusBar={STATUS_BAR}
                    chartsIntegration={CHARTS}
                    onCellSelectionModelChange={onCells}
                    showCellVerticalBorder
                />
            </Box>
            {picked && (
                <Card
                    variant="outlined"
                    aria-label={\`\${picked.row.warehouse} \${t.capacity.week(picked.week)}\`}
                >
                    <CardContent
                        sx={{ display: "flex", flexWrap: "wrap", gap: 3, alignItems: "center" }}
                    >
                        <Stack sx={{ gap: 0.5 }}>
                            <Typography variant="subtitle1" component="h3">
                                {picked.row.warehouse}, {t.capacity.week(picked.week)}
                                {weekField(picked.week) === thisWeek && \` (\${t.capacity.thisWeek})\`}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {date.format(weekStart(now.getFullYear(), picked.week))} –{" "}
                                {date.format(
                                    new Date(
                                        weekStart(now.getFullYear(), picked.week).getTime() +
                                            6 * 86_400_000,
                                    ),
                                )}
                            </Typography>
                        </Stack>
                        <Chip
                            color={level(picked.row.weeks[picked.week - 1]).color}
                            label={level(picked.row.weeks[picked.week - 1]).label}
                        />
                        <ValueRow
                            label={t.capacity.use}
                            value={\`\${picked.row.weeks[picked.week - 1]}%\`}
                        />
                        <ValueRow
                            label={t.capacity.pallets}
                            value={\`\${n.format(Math.round((picked.row.pallets * picked.row.weeks[picked.week - 1]) / 100))} / \${n.format(picked.row.pallets)}\`}
                        />
                        <Stack direction="row" sx={{ gap: 1, ml: "auto" }}>
                            <Button
                                variant="outlined"
                                size="small"
                                onClick={() => apiRef.current?.openChart({ type: "line" })}
                            >
                                {t.capacity.chart}
                            </Button>
                            {picked.row.warehouseId >= 0 && (
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={() => onOpenShipments(picked.row.warehouse)}
                                >
                                    {t.capacity.shipments}
                                </Button>
                            )}
                        </Stack>
                    </CardContent>
                </Card>
            )}
        </Stack>
    );
}
`;export{e as default};