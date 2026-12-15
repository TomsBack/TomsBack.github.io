var e=`import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import StorefrontIcon from "@mui/icons-material/Storefront";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { memo, useCallback, useMemo, type JSX } from "react";

import Grid, {
    numberColumn,
    statusColumn,
    textColumn,
    type GridColumnDef,
    type OnCellEditCommit,
} from "../../../../../index";
import { WAREHOUSES } from "../../data/entities";
import { reorderPointAt, type CatalogRow } from "./catalogData";
import { ProductArt } from "./productArt";
import type { CatalogText } from "./text";

interface StockLine {
    readonly id: string;
    readonly warehouse: string;
    readonly region: string;
    readonly onHand: number;
    readonly reorderPoint: number;
    readonly cover: number;
    readonly state: "out" | "low" | "ok";
}

export const PANEL_HEIGHT = 380;
const FEATURES = {
    pagination: false,
    toolbar: false,
    groupingZone: false,
    columnReorder: false,
    selectionColumn: false,
} as const;
const lineId = (l: StockLine) => l.id;

export interface StockPanelProps {
    readonly row: CatalogRow;
    readonly text: CatalogText;
    readonly onStock: (row: CatalogRow, warehouseId: number, units: number) => void;
    readonly onReorder: (row: CatalogRow) => void;
    readonly onSupplier: (row: CatalogRow) => void;
}

/** A product's facts and its stock in each warehouse, editable, in the row's detail panel. */
export const StockPanel = memo(function StockPanel({
    row,
    text,
    onStock,
    onReorder,
    onSupplier,
}: StockPanelProps): JSX.Element {
    // Units a warehouse sells a day: a twelfth of the monthly average, over 30 days.
    const daily = row.sales.reduce((a, b) => a + b, 0) / 12 / 30 / WAREHOUSES.length;
    const lines = useMemo<StockLine[]>(
        () =>
            WAREHOUSES.map((w) => {
                const onHand = row.stock[w.id];
                const reorderPoint = reorderPointAt(row.productId, w.id);
                return {
                    id: String(w.id),
                    warehouse: w.name,
                    region: w.region,
                    onHand,
                    reorderPoint,
                    cover: daily > 0 ? Math.floor(onHand / daily) : 0,
                    state: onHand === 0 ? "out" : onHand < reorderPoint ? "low" : "ok",
                };
            }),
        [row, daily],
    );
    const f = text.fields;
    const columns = useMemo<GridColumnDef<StockLine>[]>(
        () => [
            textColumn<StockLine>("warehouse", { header: f.warehouse, size: 130 }),
            textColumn<StockLine>("region", { header: f.region, size: 120 }),
            numberColumn<StockLine>("onHand", {
                header: f.onHand,
                size: 110,
                meta: {
                    editable: true,
                    footer: "sum",
                    validate: (value) =>
                        typeof value === "number" && Number.isInteger(value) && value >= 0
                            ? null
                            : text.needWhole,
                },
            }),
            numberColumn<StockLine>("reorderPoint", { header: f.reorderPoint, size: 140 }),
            numberColumn<StockLine>("cover", { header: f.cover, size: 130 }),
            statusColumn<StockLine>("state", {
                header: f.state,
                size: 120,
                colors: { out: "error", low: "warning", ok: "success" },
                labels: text.stockState,
            }),
        ],
        [f, text],
    );
    const commit = useCallback<OnCellEditCommit<StockLine>>(
        ({ rowId, value }) => onStock(row, Number(rowId), value as number),
        [onStock, row],
    );
    const margin = (row.price - row.cost) / row.price;
    const facts: [string, string][] = [
        [text.facts.supplier, row.supplierName],
        [text.facts.leadTime, text.facts.days(row.leadTimeDays)],
        [text.facts.weight, \`\${text.num(row.weightKg)} kg\`],
        [text.facts.launched, text.date(row.launched)],
        [text.facts.margin, text.percent(margin)],
        [text.facts.totalStock, text.num(row.stockTotal)],
    ];

    return (
        <Stack
            direction={{ xs: "column", md: "row" }}
            useFlexGap
            sx={{ gap: 2, p: 2, height: PANEL_HEIGHT, boxSizing: "border-box", overflow: "auto" }}
        >
            <Stack useFlexGap sx={{ gap: 1, width: { md: 280 }, flex: "none" }}>
                <Stack direction="row" useFlexGap sx={{ gap: 1.5, alignItems: "center" }}>
                    <ProductArt
                        productId={row.productId}
                        category={row.category}
                        subcategory={row.subcategory}
                        size={88}
                        label={row.name}
                    />
                    <Box>
                        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
                            {row.name}
                        </Typography>
                        <Stack direction="row" useFlexGap sx={{ gap: 0.5, flexWrap: "wrap" }}>
                            <Chip size="small" label={row.sku} />
                            <Chip size="small" variant="outlined" label={text.status[row.status]} />
                        </Stack>
                    </Box>
                </Stack>
                <Box
                    component="dl"
                    sx={{
                        display: "grid",
                        gridTemplateColumns: "auto 1fr",
                        columnGap: 2,
                        rowGap: 0.5,
                        m: 0,
                        "& dt": { color: "text.secondary" },
                        "& dd": { m: 0, fontVariantNumeric: "tabular-nums" },
                    }}
                >
                    {facts.map(([label, value]) => (
                        <Box key={label} sx={{ display: "contents" }}>
                            <Typography component="dt" variant="body2">
                                {label}
                            </Typography>
                            <Typography component="dd" variant="body2">
                                {value}
                            </Typography>
                        </Box>
                    ))}
                </Box>
                <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
                    <Button
                        size="small"
                        variant="contained"
                        startIcon={<LocalShippingIcon />}
                        disabled={row.status === "discontinued"}
                        onClick={() => onReorder(row)}
                    >
                        {text.reorder}
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={<StorefrontIcon />}
                        onClick={() => onSupplier(row)}
                    >
                        {text.openSupplier}
                    </Button>
                </Stack>
            </Stack>
            <Box sx={{ flex: 1, minWidth: 0, minHeight: 240 }}>
                <Grid<StockLine>
                    data={lines}
                    columns={columns}
                    getRowId={lineId}
                    locale={text.grid}
                    height="100%"
                    features={FEATURES}
                    initialDensity="compact"
                    onCellEditCommit={commit}
                    aria-label={\`\${text.stock}: \${row.name}\`}
                />
            </Box>
        </Stack>
    );
});
`;export{e as default};