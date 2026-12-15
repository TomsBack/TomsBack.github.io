var e=`import { Box, Button, Chip, Stack } from "@mui/material";
import { useCallback, useMemo, useState, type JSX } from "react";

import {
    between,
    dateColumn,
    Grid,
    matchRules,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridCellParams,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { ControlBar } from "../../shell/controls";
import { SalesChart, type MonthRange } from "./salesChart";
import {
    makeSalesData,
    MONTHS,
    monthLabel,
    monthStart,
    type Customer,
    type Order,
    type Region,
} from "./salesData";

const DATA = makeSalesData(400, 25_000);
const DAY_MS = 86_400_000;

const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
});
const CURRENCY = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
const sumFooter = { footer: "sum", footerFormat: usd.format } as const;

const regionColumns: GridColumnDef<Region>[] = [
    textColumn<Region>("name", { header: "Region", size: 110 }),
    textColumn<Region>("manager", { size: 130 }),
    numberColumn<Region>("customers", { size: 110, meta: { footer: "sum" } }),
    numberColumn<Region>("orders", { size: 90, meta: { footer: "sum" } }),
    numberColumn<Region>("sales", { size: 130, format: CURRENCY, meta: sumFooter }),
];
const customerColumns: GridColumnDef<Customer>[] = [
    textColumn<Customer>("name", { header: "Customer", size: 200 }),
    textColumn<Customer>("region", { size: 100 }),
    textColumn<Customer>("segment", { size: 110 }),
    numberColumn<Customer>("orders", { size: 90, meta: { footer: "sum" } }),
    numberColumn<Customer>("sales", { size: 120, format: CURRENCY, meta: sumFooter }),
];
const orderColumns: GridColumnDef<Order>[] = [
    textColumn<Order>("id", { header: "Order", size: 90 }),
    dateColumn<Order>("date", { size: 120, format: { dateStyle: "medium", timeZone: "UTC" } }),
    textColumn<Order>("customer", { size: 190 }),
    textColumn<Order>("region", { size: 100 }),
    textColumn<Order>("product", { size: 120 }),
    numberColumn<Order>("quantity", { header: "Qty", size: 100, meta: { footer: "sum" } }),
    numberColumn<Order>("total", { size: 110, format: CURRENCY, meta: sumFooter }),
    textColumn<Order>("status", { size: 100 }),
];

const byId = (row: { id: string }) => row.id;
const regionId = (row: Region) => row.name;
const GRID_FEATURES = {
    quickFilter: true,
    pagination: false,
    groupingZone: false,
    densityButton: false,
} as const;
const ORDER_FEATURES = { ...GRID_FEATURES, selectionColumn: false } as const;
const HIDE_BUTTONS = { reset: true, export: true } as const;
const NONE: GridState["rowSelection"] = {};

type Filters = GridState["columnFilters"];
type Selection = GridState["rowSelection"];

const selectedIds = (selection: Selection): string[] =>
    Object.keys(selection).filter((id) => selection[id]);

/** The orders' date filter for a month range: from the first day to the last, both kept. */
const monthsFilter = ([from, to]: MonthRange) =>
    matchRules(between("date", monthStart(from), new Date(monthStart(to + 1).getTime() - DAY_MS)));

/** Per customer and region: orders and sales in \`range\`, or in every month. */
function totalsIn(range: MonthRange | null) {
    const customers = new Map<string, { orders: number; sales: number }>();
    for (const order of DATA.orders) {
        if (range && (order.month < range[0] || order.month > range[1])) continue;
        const t = customers.get(order.customerId);
        if (t) {
            t.orders++;
            t.sales += order.total;
        } else customers.set(order.customerId, { orders: 1, sales: order.total });
    }
    const customerRows: Customer[] = DATA.customers.map((c) => ({
        ...c,
        orders: customers.get(c.id)?.orders ?? 0,
        sales: customers.get(c.id)?.sales ?? 0,
    }));
    const regionRows: Region[] = DATA.regions.map((r) => ({
        ...r,
        customers: 0,
        orders: 0,
        sales: 0,
    }));
    const regionOf = new Map(regionRows.map((r) => [r.name, r]));
    for (const c of customerRows) {
        if (c.orders === 0) continue;
        const region = regionOf.get(c.region)!;
        region.customers++;
        region.orders += c.orders;
        region.sales += c.sales;
    }
    return { customerRows, regionRows };
}

export default function LinkedGridsDemo(): JSX.Element {
    const customersApi = useGridApiRef<Customer>();
    const [regionSelection, setRegionSelection] = useState<Selection>(NONE);
    const [customerSelection, setCustomerSelection] = useState<Selection>(NONE);
    const [orderFilters, setOrderFilters] = useState<Filters>([]);
    const [search, setSearch] = useState("");
    // The range the chart brushed, with the filter value it wrote: a filter changed in the grid
    // that is not this value ends the brush.
    const [brushed, setBrushed] = useState<{ range: MonthRange; value: unknown } | null>(null);
    const dateFilter = orderFilters.find((f) => f.id === "date");
    const brush = brushed && dateFilter?.value === brushed.value ? brushed.range : null;

    const regionNames = useMemo(() => new Set(selectedIds(regionSelection)), [regionSelection]);
    const customerIds = useMemo(() => new Set(selectedIds(customerSelection)), [customerSelection]);
    const { customerRows, regionRows } = useMemo(() => totalsIn(brush), [brush]);

    const customerFilter = useMemo(
        () =>
            regionNames.size || brush
                ? (c: Customer) =>
                      (!regionNames.size || regionNames.has(c.region)) && (!brush || c.orders > 0)
                : undefined,
        [regionNames, brush],
    );
    const orderFilter = useMemo(
        () =>
            regionNames.size || customerIds.size
                ? (o: Order) =>
                      (!regionNames.size || regionNames.has(o.region)) &&
                      (!customerIds.size || customerIds.has(o.customerId))
                : undefined,
        [regionNames, customerIds],
    );
    const monthTotals = useMemo(() => {
        const totals = new Array<number>(MONTHS).fill(0);
        for (const o of DATA.orders) if (!orderFilter || orderFilter(o)) totals[o.month] += o.total;
        return totals;
    }, [orderFilter]);

    const selectRegions = useCallback((next: Selection) => {
        setRegionSelection(next);
        const names = new Set(selectedIds(next));
        if (names.size === 0) return;
        // Customers outside the regions leave the selection with their rows.
        const regionOf = new Map(DATA.customers.map((c) => [c.id, c.region]));
        setCustomerSelection((old) => {
            const kept = selectedIds(old).filter((id) => names.has(regionOf.get(id)!));
            return kept.length === selectedIds(old).length
                ? old
                : Object.fromEntries(kept.map((id) => [id, true]));
        });
    }, []);
    const setBrush = useCallback((range: MonthRange | null) => {
        const value = range ? monthsFilter(range) : null;
        setBrushed(range ? { range, value } : null);
        setOrderFilters((old) => {
            const rest = old.filter((f) => f.id !== "date");
            return value ? [...rest, { id: "date", value }] : rest;
        });
    }, []);
    // An order's customer, double-clicked: select it alone in the customers grid and show it.
    const openCustomer = useCallback(
        (params: GridCellParams<Order>) => {
            if (params.field !== "customer") return;
            const api = customersApi.current;
            api?.selectRow(params.row.customerId, true, true);
            void api?.scrollToRow(params.row.customerId, { align: "center" });
        },
        [customersApi],
    );
    const clearAll = () => {
        setRegionSelection(NONE);
        setCustomerSelection(NONE);
        setOrderFilters([]);
        setSearch("");
    };

    const customerNames = selectedIds(customerSelection).map(
        (id) => DATA.customers.find((c) => c.id === id)?.name ?? id,
    );
    const links = [
        regionNames.size > 0 && {
            key: "regions",
            label: \`Regions: \${[...regionNames].join(", ")}\`,
            clear: () => selectRegions(NONE),
        },
        customerNames.length > 0 && {
            key: "customers",
            label:
                customerNames.length <= 2
                    ? \`Customers: \${customerNames.join(", ")}\`
                    : \`Customers: \${customerNames.length}\`,
            clear: () => setCustomerSelection(NONE),
        },
        brush && {
            key: "months",
            label:
                brush[0] === brush[1]
                    ? \`Months: \${monthLabel(brush[0])}\`
                    : \`Months: \${monthLabel(brush[0])} to \${monthLabel(brush[1])}\`,
            clear: () => setBrush(null),
        },
        search && { key: "search", label: \`Search: \${search}\`, clear: () => setSearch("") },
    ].filter((l): l is { key: string; label: string; clear: () => void } => !!l);

    return (
        <Box>
            <ControlBar>
                <Stack
                    component="ul"
                    aria-label="Links"
                    direction="row"
                    useFlexGap
                    sx={{ flexWrap: "wrap", gap: 1, minHeight: 32, m: 0, p: 0, listStyle: "none" }}
                >
                    {links.map((l) => (
                        <li key={l.key}>
                            <Chip
                                label={l.label}
                                onDelete={l.clear}
                                color="primary"
                                variant="outlined"
                            />
                        </li>
                    ))}
                </Stack>
                <Button size="small" disabled={links.length === 0} onClick={clearAll}>
                    Clear all
                </Button>
            </ControlBar>
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
                    gap: 2,
                    "& > *": { minWidth: 0 },
                }}
            >
                <Grid
                    aria-label="Regions"
                    data={regionRows}
                    columns={regionColumns}
                    getRowId={regionId}
                    rowSelection={regionSelection}
                    onRowSelectionChange={selectRegions}
                    globalFilter={search}
                    onGlobalFilterChange={setSearch}
                    features={GRID_FEATURES}
                    hideToolbarButtons={HIDE_BUTTONS}
                    density="compact"
                    height={300}
                />
                <SalesChart totals={monthTotals} brush={brush} onBrush={setBrush} />
                <Grid
                    aria-label="Customers"
                    apiRef={customersApi}
                    data={customerRows}
                    columns={customerColumns}
                    getRowId={byId}
                    externalFilter={customerFilter}
                    rowSelection={customerSelection}
                    onRowSelectionChange={setCustomerSelection}
                    globalFilter={search}
                    onGlobalFilterChange={setSearch}
                    features={GRID_FEATURES}
                    hideToolbarButtons={HIDE_BUTTONS}
                    density="compact"
                    height={440}
                />
                <Grid
                    aria-label="Orders"
                    data={DATA.orders}
                    columns={orderColumns}
                    getRowId={byId}
                    externalFilter={orderFilter}
                    columnFilters={orderFilters}
                    onColumnFiltersChange={setOrderFilters}
                    globalFilter={search}
                    onGlobalFilterChange={setSearch}
                    onCellDoubleClick={openCustomer}
                    features={ORDER_FEATURES}
                    density="compact"
                    height={440}
                />
            </Box>
        </Box>
    );
}
`;export{e as default};