var e=`import BarChartIcon from "@mui/icons-material/BarChart";
import FunctionsIcon from "@mui/icons-material/Functions";
import PieChartIcon from "@mui/icons-material/PieChart";
import { Button, Stack, ToggleButton } from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type RefObject } from "react";

import Grid, {
    type GridApi,
    type GridChartType,
    type GridRow,
    type OnCellEditCommit,
} from "../../../../../index";
import {
    FORECAST_FORMATS,
    FORECAST_MERGES,
    forecastColumns,
    QUARTER_RANGES,
    relabel,
    SHARE_RANGES,
    type ForecastRow,
} from "./forecast";
import type { StudioText } from "./text";

const ROW_NUMBERS = { order: "data" } as const;
const FEATURES = {
    pagination: false,
    groupingZone: false,
    sorting: false,
    selectionColumn: false,
    find: true,
} as const;
const CHARTS = { dock: "docked" } as const;
const rowId = (r: ForecastRow) => r.id;
const rowClass = (row: GridRow<ForecastRow>) =>
    row.original.kind === "title"
        ? "studio-title"
        : row.original.kind === "total"
          ? "studio-total"
          : "";

export interface ForecastSheetProps {
    readonly rows: ForecastRow[];
    readonly onRowsChange: (update: (rows: ForecastRow[]) => ForecastRow[]) => void;
    readonly text: StudioText;
    readonly apiRef: RefObject<GridApi<ForecastRow> | null>;
}

/** The forecast as a formula sheet with merged titles, value colors and charts of its ranges. */
export default function ForecastSheet({
    rows,
    onRowsChange,
    text,
    apiRef,
}: ForecastSheetProps): JSX.Element {
    const [showFormulas, setShowFormulas] = useState(false);
    const charts = useRef(new Map<string, string>());
    const columns = useMemo(() => forecastColumns(text), [text]);

    // Labels follow the language; edited labels without a key stay.
    useEffect(() => {
        onRowsChange((all) => relabel(all, text));
    }, [text, onRowsChange]);

    const openChart = (key: "quarter" | "share", type: GridChartType) => {
        const api = apiRef.current;
        if (!api) return;
        const open = charts.current.get(key);
        if (open && api.getChartModels().some((m) => m.id === open)) {
            api.closeChart(open);
            charts.current.delete(key);
            return;
        }
        const id = api.openChart({
            ranges: key === "quarter" ? QUARTER_RANGES : SHARE_RANGES,
            type,
            title: key === "quarter" ? text.quarterChart : text.shareChart,
            legend: true,
        });
        if (id) charts.current.set(key, id);
    };

    // Open charts take the new language's title.
    useEffect(() => {
        const api = apiRef.current;
        for (const [key, id] of charts.current)
            api?.updateChart(id, {
                title: key === "quarter" ? text.quarterChart : text.shareChart,
            });
    }, [text, apiRef]);

    const commit = useCallback<OnCellEditCommit<ForecastRow>>(
        ({ rowId: id, columnId, value }) =>
            onRowsChange((all) =>
                all.map((r) =>
                    r.id === id
                        ? // A typed label drops the key, so a language switch keeps it.
                          {
                              ...r,
                              [columnId]: value,
                              ...(columnId === "line" ? { labelKey: undefined } : {}),
                          }
                        : r,
                ),
            ),
        [onRowsChange],
    );

    return (
        <Stack sx={{ height: "100%", minHeight: 0, gap: 1 }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}
            >
                <ToggleButton
                    value="formulas"
                    size="small"
                    selected={showFormulas}
                    onChange={() => setShowFormulas((s) => !s)}
                    sx={{ gap: 0.5, px: 1.25 }}
                >
                    <FunctionsIcon fontSize="small" />
                    {text.formulas}
                </ToggleButton>
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<BarChartIcon />}
                    onClick={() => openChart("quarter", "stackedBar")}
                >
                    {text.quarterChart}
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PieChartIcon />}
                    onClick={() => openChart("share", "donut")}
                >
                    {text.shareChart}
                </Button>
            </Stack>
            <Stack sx={{ flex: 1, minHeight: 0 }}>
                <Grid<ForecastRow>
                    data={rows}
                    columns={columns}
                    getRowId={rowId}
                    locale={text.grid}
                    height="100%"
                    features={FEATURES}
                    formulas={{ showFormulas, onShowFormulasChange: setShowFormulas }}
                    cellSelection
                    rowNumbers={ROW_NUMBERS}
                    mergedCells={FORECAST_MERGES}
                    conditionalFormatting={FORECAST_FORMATS}
                    rowClassName={rowClass}
                    onCellEditCommit={commit}
                    chartsIntegration={CHARTS}
                    initialDensity="compact"
                    apiRef={apiRef}
                    aria-label={text.datasets.forecast}
                />
            </Stack>
        </Stack>
    );
}
`;export{e as default};