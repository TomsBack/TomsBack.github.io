var e=`import AutoFixHighOutlined from "@mui/icons-material/AutoFixHighOutlined";
import ChevronLeft from "@mui/icons-material/ChevronLeft";
import ChevronRight from "@mui/icons-material/ChevronRight";
import { Button, IconButton, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { useCallback, useMemo, useState, type JSX } from "react";

import {
    csCZ,
    enUS,
    Grid,
    numberColumn,
    textColumn,
    type GridCellParams,
    type GridColumnDef,
    type GridPinnedRows,
    type OnCellEditCommit,
} from "../../../../../index";
import { WAREHOUSES } from "../../data/entities";
import {
    autoPlan,
    capacityRow,
    DAY_FIELDS,
    dayFieldIndex,
    mondayOf,
    plannedRow,
    rowTotal,
    type ReceivingPlans,
    type ReceivingRow,
} from "./receiving";
import type { PurchasingText } from "./text";

const DAY_MS = 86_400_000;
const FEATURES = {
    quickFilter: false,
    selectionColumn: false,
    sorting: false,
    pagination: false,
} as const;
const STATUS_BAR = { panels: [{ panel: "aggregation", align: "right" }] } as const;
const PINNING = { start: ["supplier"], end: ["total"] };
const receivingRowId = (r: ReceivingRow) => r.id;

function receivingColumns(
    t: PurchasingText,
    monday: number,
    tag: string,
): GridColumnDef<ReceivingRow>[] {
    const dayNumber = new Intl.DateTimeFormat(tag, { day: "numeric", timeZone: "UTC" });
    const full = new Intl.DateTimeFormat(tag, { dateStyle: "full", timeZone: "UTC" });
    return [
        textColumn<ReceivingRow>(
            (r) =>
                r.kind === "planned"
                    ? t.receiving.planned
                    : r.kind === "capacity"
                      ? t.receiving.capacity
                      : r.supplier,
            { id: "supplier", header: t.col.dock, size: 190 },
        ),
        ...DAY_FIELDS.map((field, d) =>
            numberColumn<ReceivingRow>(field, {
                header: \`\${t.receiving.days[d]} \${dayNumber.format(monday + d * DAY_MS)}\`,
                size: 88,
                meta: {
                    title: full.format(monday + d * DAY_MS),
                    editable: (r: ReceivingRow) => r.kind === "plan",
                    validate: (value) =>
                        typeof value === "number" && value >= 0 && Number.isInteger(value)
                            ? null
                            : t.receiving.pallets,
                },
            }),
        ),
        numberColumn<ReceivingRow>(rowTotal, { id: "total", header: t.col.total, size: 96 }),
    ];
}

/** One warehouse's inbound pallets for a week, against dock capacity per day. */
export function ReceivingView({
    plans,
    t,
    language,
    warehouseId,
    onWarehouse,
    weekOffset,
    onWeekOffset,
}: {
    plans: ReceivingPlans;
    t: PurchasingText;
    language: "en" | "cs";
    warehouseId: number;
    onWarehouse: (id: number) => void;
    weekOffset: number;
    onWeekOffset: (offset: number) => void;
}): JSX.Element {
    const tag = language === "cs" ? "cs-CZ" : "en-US";
    const [thisMonday] = useState(() => mondayOf(Date.now()));
    const monday = thisMonday + weekOffset * 7 * DAY_MS;
    const [rows, setRows] = useState(() => plans.get(warehouseId, monday));
    const [shown, setShown] = useState({ warehouseId, monday });
    if (shown.warehouseId !== warehouseId || shown.monday !== monday) {
        setShown({ warehouseId, monday });
        setRows(plans.get(warehouseId, monday));
    }

    const capacity = useMemo(() => capacityRow(warehouseId), [warehouseId]);
    const planned = useMemo(() => plannedRow(rows), [rows]);
    const pinned = useMemo<GridPinnedRows<ReceivingRow>>(
        () => ({ bottom: [planned, capacity] }),
        [planned, capacity],
    );
    const columns = useMemo(() => receivingColumns(t, monday, tag), [t, monday, tag]);

    const save = (next: ReceivingRow[]) => {
        plans.set(warehouseId, monday, next);
        setRows(next);
    };

    const commit: OnCellEditCommit<ReceivingRow> = ({ rowId, columnId, value }) => {
        if (dayFieldIndex(columnId) < 0 || typeof value !== "number") return;
        save(rows.map((r) => (r.id === rowId ? { ...r, [columnId]: value } : r)));
    };

    const overClass = useCallback(
        (p: GridCellParams<ReceivingRow>) => {
            const d = dayFieldIndex(p.field);
            if (d < 0 || p.row.kind === "capacity") return undefined;
            const f = DAY_FIELDS[d];
            return planned[f] > capacity[f] ? "pur-over" : undefined;
        },
        [planned, capacity],
    );

    const weekNumber = isoWeekOf(monday);
    const range = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", timeZone: "UTC" });
    const overDays = DAY_FIELDS.filter((f) => planned[f] > capacity[f]).length;

    return (
        <Stack sx={{ flex: 1, minHeight: 0, gap: 1.5 }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 2, alignItems: "center", flexWrap: "wrap" }}
            >
                <TextField
                    select
                    size="small"
                    label={t.receiving.warehouse}
                    value={String(warehouseId)}
                    onChange={(e) => onWarehouse(Number(e.target.value))}
                    sx={{ minWidth: 180 }}
                >
                    {WAREHOUSES.map((w) => (
                        <MenuItem key={w.id} value={String(w.id)}>
                            {w.name}
                        </MenuItem>
                    ))}
                </TextField>
                <Stack direction="row" sx={{ alignItems: "center" }}>
                    <IconButton
                        aria-label={t.receiving.previous}
                        onClick={() => onWeekOffset(weekOffset - 1)}
                    >
                        <ChevronLeft />
                    </IconButton>
                    <Typography
                        variant="body2"
                        sx={{
                            minWidth: 150,
                            textAlign: "center",
                            fontVariantNumeric: "tabular-nums",
                        }}
                        aria-live="polite"
                    >
                        {t.receiving.weekLabel(
                            weekNumber,
                            \`\${range.format(monday)} – \${range.format(monday + 6 * DAY_MS)}\`,
                        )}
                    </Typography>
                    <IconButton
                        aria-label={t.receiving.next}
                        onClick={() => onWeekOffset(weekOffset + 1)}
                    >
                        <ChevronRight />
                    </IconButton>
                </Stack>
                {overDays > 0 && (
                    <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>
                        {\`\${t.receiving.over}: \${overDays}\`}
                    </Typography>
                )}
                <Button
                    variant="outlined"
                    size="small"
                    startIcon={<AutoFixHighOutlined />}
                    onClick={() => save(autoPlan(rows, capacity))}
                    sx={{ ml: "auto" }}
                >
                    {t.receiving.autoPlan}
                </Button>
            </Stack>
            <Grid<ReceivingRow>
                data={rows}
                columns={columns}
                getRowId={receivingRowId}
                pinnedRows={pinned}
                locale={language === "cs" ? csCZ : enUS}
                aria-label={t.grid.receiving}
                features={FEATURES}
                height="100%"
                density="compact"
                initialColumnPinning={PINNING}
                cellSelection
                statusBar={STATUS_BAR}
                getCellClassName={overClass}
                onCellEditCommit={commit}
            />
        </Stack>
    );
}

function isoWeekOf(monday: number): number {
    const thursday = new Date(monday + 3 * DAY_MS);
    const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
    return 1 + Math.floor((thursday.getTime() - yearStart) / (7 * DAY_MS));
}
`;export{e as default};