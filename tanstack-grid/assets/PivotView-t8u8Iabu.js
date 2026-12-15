var e=`import InsertChartOutlined from "@mui/icons-material/InsertChartOutlined";
import { Box, Button, Chip, Stack } from "@mui/material";
import { useMemo, useState, type JSX } from "react";

import {
    Grid,
    pivotDateField,
    useGridApiRef,
    type ColumnarDataSource,
    type GridPivotModel,
} from "../../../../../index";
import type { AtlasWorkspace } from "../../contract";
import { orderColumns } from "./columns";
import type { Order } from "./data/orderModel";
import type { OrdersText, OrdersWords } from "./i18n";

const PRESETS: readonly { id: string; nameKey: keyof OrdersText; model: GridPivotModel }[] = [
    {
        id: "revenue",
        nameKey: "pivotRevenue",
        model: {
            rows: [pivotDateField("orderDate", "year"), pivotDateField("orderDate", "month")],
            columns: ["region"],
            values: [{ field: "total", aggFunc: "sum" }],
        },
    },
    {
        id: "channel",
        nameKey: "pivotChannel",
        model: {
            rows: ["channel"],
            columns: ["status"],
            values: [{ field: "id", aggFunc: "count" }],
        },
    },
    {
        id: "segment",
        nameKey: "pivotSegment",
        model: {
            rows: ["segment", "country"],
            columns: [pivotDateField("orderDate", "year")],
            values: [{ field: "units", aggFunc: "sum" }],
        },
    },
    {
        id: "reps",
        nameKey: "pivotRep",
        model: {
            rows: ["rep"],
            columns: [pivotDateField("orderDate", "quarter")],
            values: [
                { field: "total", aggFunc: "sum" },
                { field: "id", aggFunc: "count" },
            ],
        },
    },
];

const FEATURES = { pivot: true, sidePanel: true, pagination: false } as const;
const CHARTS = { dock: "docked" } as const;

/** Pivots of every order, computed by the columnar worker; any pivot opens as a chart. */
export default function PivotView({
    source,
    words,
    workspace,
}: {
    source: ColumnarDataSource<Order>;
    words: OrdersWords;
    workspace: AtlasWorkspace;
}): JSX.Element {
    const { t } = words;
    const apiRef = useGridApiRef<Order>();
    const [model, setModel] = useState<GridPivotModel>(PRESETS[0].model);
    const columns = useMemo(
        () =>
            orderColumns(words, workspace, true).filter(
                (c) => c.id !== "late" && c.id !== "customerId",
            ),
        [words, workspace],
    );
    const active = PRESETS.find((p) => JSON.stringify(p.model) === JSON.stringify(model));

    return (
        <Stack useFlexGap sx={{ gap: 1, flex: 1, minHeight: 0 }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}
            >
                {PRESETS.map((p) => (
                    <Chip
                        key={p.id}
                        label={t[p.nameKey]}
                        color={active?.id === p.id ? "primary" : "default"}
                        variant={active?.id === p.id ? "filled" : "outlined"}
                        onClick={() => setModel(p.model)}
                    />
                ))}
                <Box sx={{ flex: 1 }} />
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<InsertChartOutlined />}
                    onClick={() => apiRef.current?.openChart({ source: "pivot", dock: "docked" })}
                >
                    {t.chartPivot}
                </Button>
            </Stack>
            <Box sx={{ flex: 1, minHeight: 360 }}>
                <Grid<Order>
                    aria-label={t.tabPivot}
                    apiRef={apiRef}
                    dataSource={source}
                    columns={columns}
                    features={FEATURES}
                    pivotActive
                    pivotModel={model}
                    onPivotModelChange={setModel}
                    chartsIntegration={CHARTS}
                    height="100%"
                />
            </Box>
        </Stack>
    );
}
`;export{e as default};