var e=`import { Box, Paper, Stack, Typography } from "@mui/material";
import { useMemo, useState, type JSX } from "react";

import {
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type ExportOptions,
    type GridColumnDef,
    type GridRow,
    type GridState,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { makeOrders, type OrderLine, type SalesOrder } from "../../data/d3-orders";

const { orders, lines } = makeOrders(300);
const linesByOrder = new Map<number, OrderLine[]>();
for (const line of lines) {
    const list = linesByOrder.get(line.orderId);
    if (list) list.push(line);
    else linesByOrder.set(line.orderId, [line]);
}
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const CURRENCY = { style: "currency", currency: "USD" } as const;

const orderColumns: GridColumnDef<SalesOrder>[] = [
    numberColumn<SalesOrder>("id", { header: "Order", size: 90, format: { useGrouping: false } }),
    textColumn<SalesOrder>("customer", { size: 160 }),
    textColumn<SalesOrder>("city", { size: 110 }),
    textColumn<SalesOrder>("status", { size: 110 }),
    dateColumn<SalesOrder>("ordered", { format: { dateStyle: "medium", timeZone: "UTC" } }),
    numberColumn<SalesOrder>("lineCount", { header: "Lines", size: 80 }),
    numberColumn<SalesOrder>("total", {
        format: CURRENCY,
        meta: { footer: "sum", footerFormat: usd.format },
    }),
];

const lineColumns: GridColumnDef<OrderLine>[] = [
    textColumn<OrderLine>("product", { size: 150 }),
    numberColumn<OrderLine>("quantity", { size: 100, meta: { footer: "sum" } }),
    numberColumn<OrderLine>("unitPrice", { header: "Unit price", format: CURRENCY }),
    numberColumn<OrderLine>("amount", {
        format: CURRENCY,
        meta: { footer: "sum", footerFormat: usd.format },
    }),
];

const LAYOUTS = [
    { value: "panel", label: "Panel" },
    { value: "below", label: "Below" },
    { value: "side", label: "Side" },
] as const;
type Layout = (typeof LAYOUTS)[number]["value"];

const orderId = (o: SalesOrder) => String(o.id);
const lineId = (l: OrderLine) => l.lineId;
const NO_LINES: OrderLine[] = [];
const MASTER_FEATURES = { selectionColumn: false } as const;
const NoOrder = () => <Typography variant="body2">No order selected</Typography>;
const DETAIL_SLOTS = { noRowsOverlay: NoOrder };
const DETAIL_FEATURES = {
    pagination: false,
    toolbar: false,
    groupingZone: false,
    selectionColumn: false,
} as const;
const MASTER_PAGE_SIZES = [25, 50, 100];
const PANEL_FEATURES = { ...DETAIL_FEATURES, columnReorder: false } as const;

/** One order's lines, inside the row's detail panel. */
function OrderLinesPanel({ order }: { order: SalesOrder }): JSX.Element {
    const orderLines = linesByOrder.get(order.id) ?? NO_LINES;
    return (
        <Stack useFlexGap sx={{ gap: 1, maxWidth: 720 }}>
            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 2 }}>
                <ValueRow label="Customer" value={order.customer} />
                <ValueRow label="City" value={order.city} />
                <ValueRow label="Order total" value={usd.format(order.total)} />
            </Stack>
            <Grid
                data={orderLines}
                columns={lineColumns}
                getRowId={lineId}
                features={PANEL_FEATURES}
                density="compact"
                height={Math.min(orderLines.length, 5) * 32 + 88}
            />
        </Stack>
    );
}

const renderOrderLines = (row: GridRow<SalesOrder>) => <OrderLinesPanel order={row.original} />;

// Exports write each order's lines under it: folded in Excel, indented in PDF.
const ORDER_EXPORT: ExportOptions = {
    getDetailPanelExportRows: (order: SalesOrder) => [
        ["Product", "Quantity", "Unit price", "Amount"],
        ...(linesByOrder.get(order.id) ?? NO_LINES).map((l) => [
            l.product,
            l.quantity,
            l.unitPrice,
            l.amount,
        ]),
    ],
    pdfOptions: { title: "Sales orders", footerText: "Page {page} of {pages}" },
};
const FIRST_OPEN: ReadonlySet<string> = new Set(["5001"]);

export default function MasterDetailDemo(): JSX.Element {
    const [layout, setLayout] = useState<Layout>("panel");
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({ "5001": true });
    const selectedId = Object.keys(rowSelection).find((id) => rowSelection[id]);
    const order = useMemo(() => orders.find((o) => String(o.id) === selectedId), [selectedId]);
    const orderLines = order ? (linesByOrder.get(order.id) ?? NO_LINES) : NO_LINES;

    return (
        <Box>
            <ControlBar>
                <Choices label="Detail" value={layout} options={LAYOUTS} onChange={setLayout} />
            </ControlBar>
            {layout === "panel" ? (
                <Grid
                    data={orders}
                    columns={orderColumns}
                    getRowId={orderId}
                    renderDetailPanel={renderOrderLines}
                    exportOptions={ORDER_EXPORT}
                    initialDetailPanelExpandedRowIds={FIRST_OPEN}
                    features={MASTER_FEATURES}
                    initialPageSize={25}
                    rowsPerPageOptions={MASTER_PAGE_SIZES}
                    height={560}
                />
            ) : (
                <Stack direction={layout === "side" ? "row" : "column"} useFlexGap sx={{ gap: 2 }}>
                    <Box sx={{ flex: layout === "side" ? 3 : undefined, minWidth: 0 }}>
                        <Grid
                            data={orders}
                            columns={orderColumns}
                            getRowId={orderId}
                            rowSelection={rowSelection}
                            onRowSelectionChange={setRowSelection}
                            selection={{ clickMode: "replace", range: false, drag: false }}
                            features={MASTER_FEATURES}
                            initialPageSize={25}
                            rowsPerPageOptions={MASTER_PAGE_SIZES}
                            height={layout === "side" ? 560 : 360}
                        />
                    </Box>
                    <Paper
                        variant="outlined"
                        sx={{ flex: layout === "side" ? 2 : undefined, minWidth: 0, p: 1.5 }}
                    >
                        <Typography variant="subtitle1" component="h2" sx={{ mb: 1 }}>
                            Order lines
                        </Typography>
                        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 2, mb: 1 }}>
                            <ValueRow label="Order" value={order ? String(order.id) : "None"} />
                            <ValueRow label="Customer" value={order?.customer ?? "None"} />
                            <ValueRow
                                label="Order total"
                                value={order ? usd.format(order.total) : "None"}
                            />
                        </Stack>
                        <Grid
                            data={orderLines}
                            columns={lineColumns}
                            getRowId={lineId}
                            features={DETAIL_FEATURES}
                            slots={DETAIL_SLOTS}
                            height={layout === "side" ? 420 : 260}
                        />
                    </Paper>
                </Stack>
            )}
        </Box>
    );
}
`;export{e as default};