var e=`import BarChartOutlined from "@mui/icons-material/BarChartOutlined";
import { Box, Button, LinearProgress, Stack } from "@mui/material";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";

import {
    csCZ,
    currencyColumn,
    dateColumn,
    enUS,
    Grid,
    numberColumn,
    pivotDateField,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type GridPivotModel,
} from "../../../../../index";
import { Choices } from "../../../../shell/controls";
import { loadDeliveries, type Delivery } from "./deliveries";
import type { PurchasingText } from "./text";

export type ScorePreset = "reliability" | "spend";
const PRESETS: readonly ScorePreset[] = ["reliability", "spend"];
const FEATURES = {
    quickFilter: true,
    sidePanel: true,
    selectionColumn: false,
    pagination: false,
} as const;
const CELLS = { fillHandle: false } as const;
const STATUS_BAR = { panels: [{ panel: "aggregation", align: "right" }] } as const;
const CHARTS = { dock: "docked" } as const;
const deliveryRowId = (d: Delivery) => String(d.id);

function scoreColumns(t: PurchasingText): GridColumnDef<Delivery>[] {
    return [
        textColumn<Delivery>("region", { header: t.col.region, size: 140 }),
        textColumn<Delivery>("country", { header: t.col.country, size: 130 }),
        textColumn<Delivery>("supplier", { header: t.col.supplier, size: 180 }),
        dateColumn<Delivery>("date", { header: t.col.date, size: 120 }),
        numberColumn<Delivery>("onTime", {
            header: t.col.onTime,
            size: 110,
            format: { style: "percent", maximumFractionDigits: 0 },
        }),
        numberColumn<Delivery>("leadDays", {
            header: t.col.leadDays,
            size: 110,
            format: { maximumFractionDigits: 1 },
        }),
        currencyColumn<Delivery>("spend", {
            header: t.col.spend,
            size: 140,
            currency: "EUR",
            format: { maximumFractionDigits: 0 },
        }),
    ];
}

function pivotModel(preset: ScorePreset, t: PurchasingText): GridPivotModel {
    return {
        rows: ["region", "country", "supplier"],
        columns: [pivotDateField("date", "year"), pivotDateField("date", "quarter")],
        values:
            preset === "reliability"
                ? [
                      { field: "onTime", aggFunc: "avg", displayName: t.col.onTime },
                      { field: "leadDays", aggFunc: "avg", displayName: t.col.leadDays },
                  ]
                : [{ field: "spend", aggFunc: "sum", displayName: t.col.spend }],
    };
}

/** Supplier deliveries pivoted by region, country and supplier against year and quarter. */
export function ScorecardView({
    t,
    language,
    preset,
    onPreset,
}: {
    t: PurchasingText;
    language: "en" | "cs";
    preset: ScorePreset;
    onPreset: (preset: ScorePreset) => void;
}): JSX.Element {
    const apiRef = useGridApiRef<Delivery>();
    const [rows, setRows] = useState<Delivery[] | null>(null);
    const [progress, setProgress] = useState(0);
    const [hasCells, setHasCells] = useState(false);
    const columns = useMemo(() => scoreColumns(t), [t]);
    // The side panel may change the model; a new preset or language starts from the preset again.
    const [model, setModel] = useState(() => pivotModel(preset, t));
    const [modelFor, setModelFor] = useState({ preset, t });
    if (modelFor.preset !== preset || modelFor.t !== t) {
        setModelFor({ preset, t });
        setModel(pivotModel(preset, t));
    }

    useEffect(() => {
        let live = true;
        void loadDeliveries(Date.now(), (share) => live && setProgress(share)).then(
            (loaded) => live && setRows(loaded),
        );
        return () => {
            live = false;
        };
    }, []);

    const onCells = useCallback(
        () => setHasCells((apiRef.current?.getSelectedCellsAsArray().length ?? 0) > 1),
        [apiRef],
    );

    return (
        <Stack sx={{ flex: 1, minHeight: 0, gap: 1 }}>
            <Stack direction="row" sx={{ gap: 2, alignItems: "center", flexWrap: "wrap" }}>
                <Choices
                    label={t.scorecard.preset}
                    value={preset}
                    options={PRESETS.map((p) => ({ value: p, label: t.scorecard[p] }))}
                    onChange={onPreset}
                />
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<BarChartOutlined />}
                    disabled={!hasCells}
                    onClick={() => apiRef.current?.openChart({ type: "bar" })}
                    sx={{ ml: "auto" }}
                >
                    {t.scorecard.chart}
                </Button>
            </Stack>
            {rows ? (
                <Grid<Delivery>
                    data={rows}
                    columns={columns}
                    getRowId={deliveryRowId}
                    apiRef={apiRef}
                    locale={language === "cs" ? csCZ : enUS}
                    aria-label={t.grid.scorecard}
                    features={FEATURES}
                    height="100%"
                    density="compact"
                    pivotActive
                    pivotModel={model}
                    onPivotModelChange={setModel}
                    cellSelection={CELLS}
                    statusBar={STATUS_BAR}
                    chartsIntegration={CHARTS}
                    onCellSelectionModelChange={onCells}
                />
            ) : (
                <Box sx={{ py: 4 }}>
                    <LinearProgress
                        variant="determinate"
                        value={progress * 100}
                        aria-label={t.scorecard.deliveries}
                    />
                </Box>
            )}
        </Stack>
    );
}
`;export{e as default};