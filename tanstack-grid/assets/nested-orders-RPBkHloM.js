var e=`import { Box, Stack } from "@mui/material";
import { useEffect, useSyncExternalStore, type JSX } from "react";

import {
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type CellEditCommit,
    type GridColumnDef,
    type GridRow,
} from "../../../index";
import { ValueRow } from "../../shell/controls";
import {
    OrderStore,
    PRODUCTS,
    STATUSES,
    TIERS,
    type Customer,
    type Line,
    type Order,
} from "./orderStore";

const store = new OrderStore(500, 350);
const useStoreVersion = () => useSyncExternalStore(store.subscribe, () => store.version);

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const CURRENCY = { style: "currency", currency: "USD" } as const;
const sumFooter = { footer: "sum", footerFormat: usd.format } as const;
const PRODUCT_NAMES = PRODUCTS.map(([name]) => name);
const PRICE_OF = new Map(PRODUCTS);

const positiveWhole = (value: unknown) =>
    typeof value === "number" && Number.isInteger(value) && value > 0
        ? null
        : "Whole number above 0";
const positive = (value: unknown) =>
    typeof value === "number" && value > 0 ? null : "Price above 0";

const customerColumns: GridColumnDef<Customer>[] = [
    textColumn<Customer>("name", { header: "Customer", size: 220, meta: { editable: true } }),
    textColumn<Customer>("city", { size: 120 }),
    textColumn<Customer>("tier", {
        size: 110,
        meta: { editable: true, editorOptions: TIERS },
    }),
    numberColumn<Customer>("orders", { size: 100, meta: { footer: "sum" } }),
    numberColumn<Customer>("total", { size: 150, format: CURRENCY, meta: sumFooter }),
];
const orderColumns: GridColumnDef<Order>[] = [
    textColumn<Order>("id", { header: "Order", size: 120 }),
    dateColumn<Order>("placed", {
        size: 140,
        format: { dateStyle: "medium", timeZone: "UTC" },
        meta: { editable: true },
    }),
    textColumn<Order>("status", {
        size: 120,
        meta: { editable: true, editorOptions: STATUSES },
    }),
    numberColumn<Order>("lines", { size: 90 }),
    numberColumn<Order>("total", { size: 140, format: CURRENCY, meta: sumFooter }),
];
const lineColumns: GridColumnDef<Line>[] = [
    textColumn<Line>("product", {
        size: 150,
        meta: { editable: true, editorOptions: PRODUCT_NAMES },
    }),
    numberColumn<Line>("quantity", {
        header: "Qty",
        size: 90,
        meta: { editable: true, validate: positiveWhole, footer: "sum" },
    }),
    numberColumn<Line>("unitPrice", {
        header: "Unit price",
        size: 120,
        format: CURRENCY,
        meta: { editable: true, validate: positive },
    }),
    numberColumn<Line>("amount", { size: 130, format: CURRENCY, meta: sumFooter }),
];

const byId = (row: { id: string }) => row.id;
const NESTED_FEATURES = {
    toolbar: false,
    groupingZone: false,
    selectionColumn: false,
    columnReorder: false,
} as const;
const NO_ROWS: never[] = [];
const PAGE_SIZES = [10, 25];

const saveCustomer = ({ row, columnId, value }: CellEditCommit<Customer>) =>
    store.updateCustomer(row.id, { [columnId]: value });
const saveOrder = ({ row, columnId, value }: CellEditCommit<Order>) =>
    store.updateOrder(row, { [columnId]: value });
// A new product brings its list price.
const saveLine = ({ row, columnId, value }: CellEditCommit<Line>) =>
    store.updateLine(
        row,
        columnId === "product"
            ? { product: String(value), unitPrice: PRICE_OF.get(String(value)) ?? row.unitPrice }
            : { [columnId]: value },
    );

/** An order's lines, loaded the first time its panel opens. */
function OrderLines({ order }: { order: Order }): JSX.Element {
    useStoreVersion();
    const lines = store.linesOf(order.id);
    useEffect(() => void store.load(order.id), [order.id]);
    return (
        <Grid
            aria-label={\`Lines of \${order.id}\`}
            data={lines ?? NO_ROWS}
            loading={!lines}
            columns={lineColumns}
            getRowId={byId}
            onCellEditCommit={saveLine}
            features={NESTED_FEATURES}
            density="compact"
            initialPageSize={10}
            rowsPerPageOptions={PAGE_SIZES}
        />
    );
}
const renderLines = (row: GridRow<Order>) => <OrderLines order={row.original} />;

/** A customer's orders, loaded the first time its panel opens; each order opens its lines. */
function CustomerOrders({ customer }: { customer: Customer }): JSX.Element {
    useStoreVersion();
    const orders = store.ordersOf(customer.id);
    useEffect(() => void store.load(customer.id), [customer.id]);
    return (
        <Stack useFlexGap sx={{ gap: 1, maxWidth: 820 }}>
            <Stack direction="row" useFlexGap sx={{ gap: 2, flexWrap: "wrap" }}>
                <ValueRow label="Customer" value={customer.name} />
                <ValueRow label="Customer total" value={usd.format(customer.total)} />
            </Stack>
            <Grid
                aria-label={\`Orders of \${customer.name}\`}
                data={orders ?? NO_ROWS}
                loading={!orders}
                columns={orderColumns}
                getRowId={byId}
                renderDetailPanel={renderLines}
                onCellEditCommit={saveOrder}
                features={NESTED_FEATURES}
                density="compact"
                initialPageSize={10}
                rowsPerPageOptions={PAGE_SIZES}
            />
        </Stack>
    );
}
const renderOrders = (row: GridRow<Customer>) => <CustomerOrders customer={row.original} />;

export default function NestedOrdersDemo(): JSX.Element {
    useStoreVersion();
    return (
        <Box>
            <Grid
                aria-label="Customers"
                data={store.customers}
                columns={customerColumns}
                getRowId={byId}
                renderDetailPanel={renderOrders}
                onCellEditCommit={saveCustomer}
                features={{ selectionColumn: false, groupingZone: false }}
                initialPageSize={25}
                height={640}
            />
        </Box>
    );
}
`;export{e as default};