var e=`import { Box, Card, CardActionArea, CardContent, Skeleton, Stack, Typography } from "@mui/material";
import { useEffect, useMemo, useState, type JSX } from "react";

import {
    Grid,
    greaterThanOrEqual,
    inSet,
    lessThan,
    matchRules,
    numberColumn,
    progressColumn,
    statusColumn,
    textColumn,
    useGridApiRef,
    type ColumnarDataSource,
    type DataSourceRequest,
    type GridColumnDef,
} from "../../../../../index";
import type { AtlasWorkspace } from "../../contract";
import { STATUS_COLORS } from "./columns";
import { DAY, MONTHS, OPEN_STATUSES, TODAY, type Order } from "./data/orderModel";
import type { OrdersText, OrdersWords } from "./i18n";

type Filters = DataSourceRequest["columnFilters"];
type Model = NonNullable<DataSourceRequest["aggregationModel"]>;

interface Kpi {
    id: string;
    labelKey: keyof OrdersText;
    filters: Filters;
    model: Model;
    /** What the tile shows from the totals. */
    show: (totals: Record<string, unknown>, rowCount: number, words: OrdersWords) => string;
    /** Opens the orders tab on these orders. */
    link?: Record<string, string>;
}

const OPEN: Filters = [{ id: "status", value: inSet(OPEN_STATUSES) }];
const count = (_: Record<string, unknown>, n: number, w: OrdersWords) => w.int.format(n);
const money = (field: string) => (totals: Record<string, unknown>, _: number, w: OrdersWords) =>
    w.euros.format(Number(totals[field] ?? 0));

const KPIS: readonly Kpi[] = [
    {
        id: "today",
        labelKey: "kpiToday",
        filters: [
            {
                id: "orderDate",
                value: matchRules(greaterThanOrEqual("orderDate", new Date(TODAY))),
            },
        ],
        model: { id: "count" },
        show: count,
    },
    {
        id: "open",
        labelKey: "kpiOpen",
        filters: OPEN,
        model: { id: "count" },
        show: count,
        link: { view: "open" },
    },
    {
        id: "late",
        labelKey: "kpiLate",
        filters: [
            ...OPEN,
            {
                id: "orderDate",
                value: matchRules(lessThan("orderDate", new Date(TODAY - 5 * DAY))),
            },
        ],
        model: { id: "count" },
        show: count,
        link: { view: "late" },
    },
    {
        id: "month",
        labelKey: "kpiRevenue",
        filters: [{ id: "month", value: inSet([MONTHS.at(-1)!]) }],
        model: { total: "sum" },
        show: money("total"),
    },
    {
        id: "unpaid",
        labelKey: "kpiUnpaid",
        filters: [
            { id: "status", value: inSet(["Delivered"]) },
            { id: "paid", value: inSet([false]) },
        ],
        model: { total: "sum" },
        show: money("total"),
        link: { view: "unpaid" },
    },
    {
        id: "average",
        labelKey: "kpiAverage",
        filters: [],
        model: { total: "avg" },
        show: money("total"),
    },
];

interface GroupRow {
    key: string;
    orders: number;
    revenue: number;
    share: number;
}

/** Top-level groups of one column with their order count and revenue, from the worker. */
async function groupsOf(
    source: ColumnarDataSource<Order>,
    column: string,
    signal: AbortSignal,
): Promise<GroupRow[]> {
    const answer = await source.fetch(
        {
            sorting: [],
            columnFilters: [],
            pagination: { pageIndex: 0, pageSize: 1_000 },
            groupBy: [column],
            groupKeys: [],
            aggregationModel: { total: "sum" },
        },
        { signal },
    );
    const rows = answer.rows.map((r) => ({
        key: String(source.getGroupKey!(r)),
        orders: source.getChildrenCount!(r),
        revenue: r.total ?? 0,
        share: 0,
    }));
    const all = rows.reduce((s, r) => s + r.orders, 0) || 1;
    return rows.map((r) => ({ ...r, share: Math.round((r.orders / all) * 1000) / 10 }));
}

const FEATURES = {
    pagination: false,
    toolbar: false,
    groupingZone: false,
    selectionColumn: false,
    columnReorder: false,
} as const;
const groupKey = (r: GroupRow) => r.key;

/** Today's numbers and where the money comes from, each one query to the columnar worker. */
export default function Insights({
    source,
    words,
    workspace,
}: {
    source: ColumnarDataSource<Order>;
    words: OrdersWords;
    workspace: AtlasWorkspace;
}): JSX.Element {
    const { t } = words;
    const [tiles, setTiles] = useState<Record<string, string>>({});
    const [statuses, setStatuses] = useState<GroupRow[] | null>(null);
    const [months, setMonths] = useState<GroupRow[] | null>(null);
    const [countries, setCountries] = useState<GroupRow[] | null>(null);
    const monthApi = useGridApiRef<GroupRow>();

    useEffect(() => {
        const abort = new AbortController();
        const { signal } = abort;
        void (async () => {
            for (const kpi of KPIS) {
                const answer = await source.fetch(
                    {
                        sorting: [],
                        columnFilters: kpi.filters,
                        pagination: { pageIndex: 0, pageSize: 0 },
                        aggregationModel: kpi.model,
                    },
                    { signal },
                );
                setTiles((prev) => ({
                    ...prev,
                    [kpi.id]: kpi.show(answer.aggregateRow ?? {}, answer.rowCount, words),
                }));
            }
            setStatuses(
                (await groupsOf(source, "status", signal)).sort((a, b) => b.orders - a.orders),
            );
            setMonths((await groupsOf(source, "month", signal)).slice(-36));
            setCountries(
                (await groupsOf(source, "country", signal)).sort((a, b) => b.revenue - a.revenue),
            );
        })().catch(() => {});
        return () => abort.abort();
    }, [source, words]);

    // The trend chart opens once its rows are in, docked under the month grid.
    useEffect(() => {
        if (!months) return;
        const api = monthApi.current;
        const id = api?.openChart({
            type: "line",
            dock: "docked",
            title: t.monthTrend,
            hiddenSeries: ["orders", "share"],
            legend: false,
        });
        return () => {
            if (id) api?.closeChart(id);
        };
    }, [months, monthApi, t.monthTrend]);

    const statusColumns = useMemo<GridColumnDef<GroupRow>[]>(
        () => [
            statusColumn<GroupRow>("key", {
                header: t.colStatus,
                size: 140,
                colors: STATUS_COLORS,
                labels: Object.fromEntries(Object.keys(STATUS_COLORS).map((s) => [s, words.v(s)])),
            }),
            numberColumn<GroupRow>("orders", { header: t.tabOrders, size: 110 }),
            numberColumn<GroupRow>("revenue", {
                header: t.colTotal,
                size: 150,
                format: { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
            }),
            progressColumn<GroupRow>("share", { header: "%", size: 130 }),
        ],
        [t, words],
    );
    const monthColumns = useMemo<GridColumnDef<GroupRow>[]>(
        () => [
            textColumn<GroupRow>("key", { header: t.colMonth, size: 100 }),
            numberColumn<GroupRow>("orders", { header: t.tabOrders, size: 110 }),
            numberColumn<GroupRow>("revenue", {
                header: t.colTotal,
                size: 150,
                format: { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
            }),
            numberColumn<GroupRow>("share", { header: "%", size: 80 }),
        ],
        [t],
    );
    const countryColumns = useMemo<GridColumnDef<GroupRow>[]>(
        () => [
            textColumn<GroupRow>("key", {
                header: t.colCountry,
                size: 140,
                cell: (info) => words.v(String(info.getValue())),
            }),
            numberColumn<GroupRow>("revenue", {
                header: t.colTotal,
                size: 150,
                format: { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
            }),
            progressColumn<GroupRow>("share", { header: "%", size: 150 }),
        ],
        [t, words],
    );

    return (
        <Box sx={{ overflow: "auto", flex: 1, minHeight: 0 }}>
            <Box
                sx={{
                    display: "grid",
                    gap: 1.5,
                    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                    mb: 2,
                }}
            >
                {KPIS.map((kpi) => {
                    const body = (
                        <CardContent>
                            <Typography variant="body2" color="text.secondary">
                                {t[kpi.labelKey]}
                            </Typography>
                            <Typography variant="h5" component="p">
                                {tiles[kpi.id] ?? <Skeleton width="60%" />}
                            </Typography>
                        </CardContent>
                    );
                    return (
                        <Card key={kpi.id} variant="outlined" data-kpi={kpi.id}>
                            {kpi.link ? (
                                <CardActionArea
                                    onClick={() =>
                                        workspace.open({ module: "orders", params: kpi.link })
                                    }
                                >
                                    {body}
                                </CardActionArea>
                            ) : (
                                body
                            )}
                        </Card>
                    );
                })}
            </Box>
            <Stack
                direction={{ xs: "column", lg: "row" }}
                useFlexGap
                sx={{ gap: 2, alignItems: "flex-start" }}
            >
                <Section title={t.statusMix} width={560}>
                    {statuses ? (
                        <Grid
                            data={statuses}
                            columns={statusColumns}
                            getRowId={groupKey}
                            features={FEATURES}
                            density="compact"
                            height={statuses.length * 36 + 48}
                        />
                    ) : (
                        <Skeleton variant="rounded" height={300} />
                    )}
                </Section>
                <Section title={t.monthTrend} grow>
                    {months ? (
                        <Grid
                            apiRef={monthApi}
                            data={months}
                            columns={monthColumns}
                            getRowId={groupKey}
                            features={FEATURES}
                            chartsIntegration
                            density="compact"
                            height={300}
                        />
                    ) : (
                        <Skeleton variant="rounded" height={300} />
                    )}
                </Section>
                <Section title={t.topCountries} width={460}>
                    {countries ? (
                        <Grid
                            data={countries}
                            columns={countryColumns}
                            getRowId={groupKey}
                            features={FEATURES}
                            density="compact"
                            height={countries.length * 36 + 48}
                        />
                    ) : (
                        <Skeleton variant="rounded" height={300} />
                    )}
                </Section>
            </Stack>
        </Box>
    );
}

function Section({
    title,
    grow,
    width,
    children,
}: {
    title: string;
    grow?: boolean;
    /** Px of a side section in a row; full width when sections stack. */
    width?: number;
    children: React.ReactNode;
}): JSX.Element {
    return (
        <Box
            sx={{
                flex: grow ? 1 : "none",
                minWidth: 0,
                width: { xs: "100%", xl: grow ? "auto" : width },
                maxWidth: "100%",
            }}
        >
            <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                {title}
            </Typography>
            {children}
        </Box>
    );
}
`;export{e as default};