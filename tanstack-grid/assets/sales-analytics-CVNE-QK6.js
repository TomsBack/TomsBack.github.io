var e=`import FileDownloadIcon from "@mui/icons-material/FileDownload";
import {
    Box,
    Button,
    Chip,
    FormControlLabel,
    Paper,
    Stack,
    Switch,
    Typography,
} from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import { PieChart } from "@mui/x-charts/PieChart";
import { useEffect, useMemo, useState, type JSX, type RefObject } from "react";

import Grid, {
    colorScale,
    dataBar,
    datePreset,
    dateColumn,
    gridFilteredSortedRowIdsSelector,
    numberColumn,
    textColumn,
    useGridApiRef,
    useGridSelector,
    type ConditionalFormatRule,
    type ExportOptions,
    type GridAggregationPositionModel,
    type GridApi,
    type GridColumnDef,
    type GridDatePreset,
    type GridDatePresetName,
    type GridFilterModel,
    type GridFilterModelItem,
    type GridGroupFilter,
    type GridShowValuesAs,
} from "../../../index";
import { inSlices, rowsParam } from "../../data/d3-random";
import { Choices, ControlBar, Progress, ValueRow } from "../../shell/controls";
import { CHANNELS, fillOrders, REGIONS, today, type Order } from "./orders";

const ROW_COUNT = rowsParam(500_000);
const SLICE = 50_000;
const LOCALE = "en-US";

const usd = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "USD" });
const usdShort = new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
});
const integer = new Intl.NumberFormat(LOCALE);

const columns: GridColumnDef<Order>[] = [
    numberColumn<Order>("id", { header: "Order", size: 90, format: { useGrouping: false } }),
    dateColumn<Order>("date", { size: 120, locale: LOCALE, format: { dateStyle: "medium" } }),
    textColumn<Order>("region", { size: 130 }),
    textColumn<Order>("rep", { header: "Sales rep", size: 130 }),
    textColumn<Order>("channel", { size: 120 }),
    textColumn<Order>("product", { size: 170 }),
    textColumn<Order>("category", { size: 110 }),
    numberColumn<Order>("units", { size: 100, locale: LOCALE }),
    numberColumn<Order>("margin", {
        size: 110,
        locale: LOCALE,
        format: { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 },
        meta: { excelFormat: "0.0%" },
    }),
    numberColumn<Order>("revenue", {
        size: 270,
        locale: LOCALE,
        format: { style: "currency", currency: "USD" },
        meta: { excelFormat: "$#,##0.00" },
    }),
];

// The money stays in sight while the other columns scroll.
const PINNED = { start: [], end: ["margin", "revenue"] };
// Biggest first: groups by their revenue total, orders within them too.
const SORTING = [{ id: "revenue", desc: true }];

// Bars and the color scale go to Excel as its own rules, so they follow edits there too.
const FORMATS: ConditionalFormatRule<Order>[] = [
    { columns: ["revenue"], style: dataBar({ min: 0, max: 600 }) },
    {
        columns: ["margin"],
        style: colorScale({ min: 0.15, max: 0.6, colors: ["error", "transparent", "success"] }),
    },
];

// One column holds every group level, so "Region, rep" reads as a tree.
const GROUP_COLUMN = { header: "Group", size: 230 };
const AGGREGATION = { revenue: ["sum", "avg"], units: "sum", margin: "avg" };

const EXPORT_OPTIONS: ExportOptions = {
    excelOptions: {
        excelStyles: [
            {
                id: "header",
                font: { bold: true, color: "#ffffff" },
                interior: { color: "#37474f" },
            },
            { id: "groupRow", font: { bold: true }, interior: { color: "#eceff1" } },
        ],
        showValuesAsComments: true,
    },
};

const PERIODS = [
    { value: "all", label: "All time" },
    { value: "thisQuarter", label: "This quarter" },
    { value: "lastQuarter", label: "Last quarter" },
    { value: "thisYear", label: "This year" },
    { value: "last90", label: "Last 90 days" },
] as const;
type Period = (typeof PERIODS)[number]["value"];
const PRESETS: Record<Exclude<Period, "all">, [GridDatePresetName, number?]> = {
    thisQuarter: ["thisQuarter"],
    lastQuarter: ["lastQuarter"],
    thisYear: ["thisYear"],
    last90: ["lastNDays", 90],
};

const FOCUS = [
    { value: "all", label: "All orders" },
    { value: "large", label: "Over $250 or wholesale" },
] as const;
type Focus = (typeof FOCUS)[number]["value"];
// One OR group across two columns: either test keeps the order.
const LARGE_OR_WHOLESALE: GridFilterModelItem = {
    logicOperator: "or",
    items: [
        { field: "revenue", operator: ">", value: 250 },
        { field: "channel", operator: "equals", value: "Wholesale" },
    ],
};

const GROUP_BY = [
    { value: "region", label: "Region" },
    { value: "region>rep", label: "Region, rep" },
    { value: "channel", label: "Channel" },
    { value: "none", label: "None" },
] as const;
type GroupBy = (typeof GROUP_BY)[number]["value"];
const groupingOf = (value: GroupBy) => (value === "none" ? [] : value.split(">"));
const groupByOf = (grouping: string[]): GroupBy =>
    GROUP_BY.find((g) => g.value === (grouping.join(">") || "none"))?.value ?? "none";

const TOTALS = [
    { value: "inline", label: "In group row" },
    { value: "footer", label: "Footer row" },
] as const;
const GRAND = [
    { value: "top", label: "Top" },
    { value: "bottom", label: "Bottom" },
] as const;
type Totals = (typeof TOTALS)[number]["value"];
type Grand = (typeof GRAND)[number]["value"];

const SHOW_AS = [
    { value: "value", label: "Amount" },
    { value: "percentOfGrandTotal", label: "% of total" },
    { value: "percentOfParent", label: "% of parent" },
    { value: "runningTotal", label: "Running total" },
] as const;
type ShowAs = (typeof SHOW_AS)[number]["value"];

const BIG_REGIONS: GridGroupFilter = {
    items: [{ field: "revenue", aggregation: "sum", operator: ">", value: 1_000_000 }],
    depth: 0,
};

const isGroup = (item: GridFilterModelItem) => "items" in item;
const fieldsOf = (item: GridFilterModelItem): string[] =>
    "items" in item ? item.items.flatMap(fieldsOf) : [item.field];
const ownItem = (field: string) => (item: GridFilterModelItem) =>
    !isGroup(item) && (item as { field: string }).field === field;
const isFocusGroup = (item: GridFilterModelItem) =>
    isGroup(item) && fieldsOf(item).includes("revenue") && fieldsOf(item).includes("channel");

/** The model's items as AND terms: a model of one OR group comes back flat with \`or\`. */
const andTerms = (model: GridFilterModel): GridFilterModelItem[] =>
    model.logicOperator === "or" && model.items.length > 1
        ? [{ logicOperator: "or", items: model.items }]
        : model.items;

/** Swaps the items \`owns\` picks for \`next\`, keeping every other filter and the search. */
const withTerm = (
    model: GridFilterModel,
    owns: (item: GridFilterModelItem) => boolean,
    next: GridFilterModelItem | null,
): GridFilterModel => ({
    ...model,
    logicOperator: "and",
    items: [...andTerms(model).filter((i) => !owns(i)), ...(next ? [next] : [])],
});

const periodOf = (model: GridFilterModel): Period | "other" => {
    const item = andTerms(model).find(ownItem("date")) as
        | { operator: string; value?: GridDatePreset }
        | undefined;
    if (!item) return "all";
    if (item.operator !== "inPeriod" || !item.value) return "other";
    const { preset, days } = item.value;
    const hit = (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find(
        (k) => PRESETS[k][0] === preset && (PRESETS[k][1] ?? undefined) === (days ?? undefined),
    );
    return hit ?? "other";
};

const listOf = (model: GridFilterModel, field: string): string[] => {
    const item = andTerms(model).find(ownItem(field)) as
        | { operator: string; value?: unknown }
        | undefined;
    return item?.operator === "isAnyOf" && Array.isArray(item.value) ? item.value.map(String) : [];
};

const listTerm = (field: string, values: string[]): GridFilterModelItem | null =>
    values.length ? { field, operator: "isAnyOf", value: values } : null;

/** A click picks one value or drops it; Shift, Ctrl or Cmd adds or removes one. */
const toggled = (current: string[], value: string, add: boolean): string[] => {
    if (add)
        return current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    return current.length === 1 && current[0] === value ? [] : [value];
};

const orderId = (o: Order) => String(o.id);
const FEATURES = { quickFilter: true, pagination: false } as const;
const HEADER_ACTIONS = { filter: "inline" } as const;

export default function SalesAnalyticsDemo(): JSX.Element {
    const [rows, setRows] = useState<Order[] | null>(null);
    const [generated, setGenerated] = useState(0);

    useEffect(() => {
        const abort = new AbortController();
        const target = Array.from<Order>({ length: ROW_COUNT });
        const until = today();
        void inSlices(
            ROW_COUNT,
            SLICE,
            (s, e) => fillOrders(target, s, e, until),
            setGenerated,
            abort.signal,
        ).then((done) => {
            if (done) setRows(target);
        });
        return () => abort.abort();
    }, []);

    if (!rows) return <Progress label="Orders generated" done={generated} total={ROW_COUNT} />;
    return <Dashboard rows={rows} />;
}

interface Summary {
    orders: number;
    revenue: number;
    byRegion: number[];
    byChannel: number[];
}

/** Totals of the rows the grid keeps, read through a selector after each filter pass. */
function useSummary(apiRef: RefObject<GridApi<Order> | null>, rows: Order[]): Summary {
    const ids = useGridSelector(apiRef, gridFilteredSortedRowIdsSelector);
    return useMemo(() => {
        const regionIndex = new Map<string, number>(REGIONS.map((r, i) => [r, i]));
        const channelIndex = new Map<string, number>(CHANNELS.map((c, i) => [c, i]));
        const byRegion = REGIONS.map(() => 0);
        const byChannel = CHANNELS.map(() => 0);
        let orders = 0;
        let revenue = 0;
        for (const id of ids) {
            // Group rows have ids of their own; order ids are positions plus one.
            const row = rows[Number(id) - 1];
            if (!row) continue;
            orders++;
            revenue += row.revenue;
            byRegion[regionIndex.get(row.region)!] += row.revenue;
            byChannel[channelIndex.get(row.channel)!] += row.revenue;
        }
        return { orders, revenue, byRegion, byChannel };
    }, [ids, rows]);
}

function Dashboard({ rows }: { rows: Order[] }): JSX.Element {
    const apiRef = useGridApiRef<Order>();
    const [model, setModel] = useState<GridFilterModel>({ items: [] });
    const [grouping, setGrouping] = useState<string[]>(["region"]);
    const [totals, setTotals] = useState<Totals>("inline");
    const [grand, setGrand] = useState<Grand>("top");
    const [showAs, setShowAs] = useState<ShowAs>("value");
    const [bigRegions, setBigRegions] = useState(false);
    const summary = useSummary(apiRef, rows);

    const period = periodOf(model);
    const focus: Focus = andTerms(model).some(isFocusGroup) ? "large" : "all";
    const regions = listOf(model, "region");
    const channels = listOf(model, "channel");

    const setPeriod = (next: Period) => {
        const term =
            next === "all"
                ? null
                : { field: "date", operator: "inPeriod", value: datePreset(...PRESETS[next]) };
        setModel((m) => withTerm(m, ownItem("date"), term));
    };
    const setFocus = (next: Focus) =>
        setModel((m) => withTerm(m, isFocusGroup, next === "large" ? LARGE_OR_WHOLESALE : null));
    const pick = (field: string, current: string[], value: string, add: boolean) =>
        setModel((m) => withTerm(m, ownItem(field), listTerm(field, toggled(current, value, add))));

    const position = useMemo<GridAggregationPositionModel>(
        () => ({ group: totals, total: grand }),
        [totals, grand],
    );
    const showValuesAs = useMemo(
        () => (showAs === "value" ? undefined : { revenue: showAs as GridShowValuesAs }),
        [showAs],
    );

    const exportReport = () => {
        const label = PERIODS.find((p) => p.value === period)?.label ?? "Filtered";
        void apiRef.current?.exportRows("xlsx", {
            fileName: "sales-report",
            headerRows: [["Sales report"], [\`\${label}, \${integer.format(summary.orders)} orders\`]],
        });
    };

    return (
        <Stack useFlexGap sx={{ gap: 2 }}>
            <ControlBar>
                <Choices
                    label="Period"
                    value={period as Period}
                    options={PERIODS}
                    onChange={setPeriod}
                />
                <Choices label="Orders" value={focus} options={FOCUS} onChange={setFocus} />
            </ControlBar>
            <Stack direction={{ xs: "column", md: "row" }} useFlexGap sx={{ gap: 2 }}>
                <Paper variant="outlined" sx={{ p: 2, minWidth: 200 }}>
                    <Stack useFlexGap sx={{ gap: 1 }}>
                        <ValueRow label="Revenue" value={usd.format(summary.revenue)} />
                        <ValueRow label="Orders" value={integer.format(summary.orders)} />
                        <ValueRow
                            label="Average order"
                            value={
                                summary.orders ? usd.format(summary.revenue / summary.orders) : "-"
                            }
                        />
                        <FilterChips
                            regions={regions}
                            channels={channels}
                            onClear={(field) => setModel((m) => withTerm(m, ownItem(field), null))}
                        />
                    </Stack>
                </Paper>
                <ChartCard title="Revenue by region" hint="Click a bar to filter. Shift adds one.">
                    <BarChart
                        height={240}
                        layout="horizontal"
                        hideLegend
                        skipAnimation
                        yAxis={[
                            {
                                scaleType: "band",
                                data: REGIONS as unknown as string[],
                                width: 110,
                                colorMap: {
                                    type: "ordinal",
                                    values: REGIONS as unknown as string[],
                                    colors: REGIONS.map((r) =>
                                        regions.length === 0 || regions.includes(r)
                                            ? "#1976d2"
                                            : "#b0bec5",
                                    ),
                                },
                            },
                        ]}
                        xAxis={[{ valueFormatter: (v: number) => usdShort.format(v) }]}
                        series={[
                            {
                                data: summary.byRegion,
                                label: "Revenue",
                                valueFormatter: (v) => usd.format(v ?? 0),
                            },
                        ]}
                        onAxisClick={(event, data) => {
                            const region = REGIONS[data?.dataIndex ?? -1];
                            if (region) pick("region", regions, region, adds(event));
                        }}
                    />
                </ChartCard>
                <ChartCard title="Revenue by channel" hint="Click a slice to filter.">
                    <PieChart
                        height={240}
                        skipAnimation
                        series={[
                            {
                                innerRadius: "55%",
                                paddingAngle: 1,
                                cornerRadius: 3,
                                valueFormatter: (v) => usd.format(v.value),
                                data: CHANNELS.map((c, i) => ({
                                    id: c,
                                    label: c,
                                    value: summary.byChannel[i],
                                })),
                            },
                        ]}
                        onItemClick={(event, item) => {
                            const channel = CHANNELS[item.dataIndex];
                            if (channel) pick("channel", channels, channel, adds(event));
                        }}
                    />
                </ChartCard>
            </Stack>
            <ControlBar>
                <Choices
                    label="Group by"
                    value={groupByOf(grouping)}
                    options={GROUP_BY}
                    onChange={(next) => setGrouping(groupingOf(next))}
                />
                <Choices
                    label="Group totals"
                    value={totals}
                    options={TOTALS}
                    onChange={setTotals}
                />
                <Choices label="Grand total" value={grand} options={GRAND} onChange={setGrand} />
                <Choices label="Revenue as" value={showAs} options={SHOW_AS} onChange={setShowAs} />
                <FormControlLabel
                    control={
                        <Switch checked={bigRegions} onChange={(_, on) => setBigRegions(on)} />
                    }
                    label="Regions over $1M"
                />
                <Button
                    size="small"
                    variant="contained"
                    startIcon={<FileDownloadIcon />}
                    onClick={exportReport}
                >
                    Excel report
                </Button>
            </ControlBar>
            <Grid
                apiRef={apiRef}
                data={rows}
                columns={columns}
                getRowId={orderId}
                filterModel={model}
                onFilterModelChange={setModel}
                grouping={grouping}
                onGroupingChange={setGrouping}
                initialAggregationModel={AGGREGATION}
                aggregationPosition={position}
                showValuesAs={showValuesAs}
                groupFilter={bigRegions ? BIG_REGIONS : undefined}
                initialColumnPinning={PINNED}
                initialSorting={SORTING}
                conditionalFormatting={FORMATS}
                exportOptions={EXPORT_OPTIONS}
                features={FEATURES}
                headerActions={HEADER_ACTIONS}
                rowGroupingColumnMode="single"
                groupingColDef={GROUP_COLUMN}
                groupRowsSticky
                height={560}
            />
        </Stack>
    );
}

const adds = (event: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean } | null) =>
    !!event && (!!event.shiftKey || !!event.ctrlKey || !!event.metaKey);

function ChartCard({
    title,
    hint,
    children,
}: {
    title: string;
    hint: string;
    children: JSX.Element;
}): JSX.Element {
    return (
        <Paper
            variant="outlined"
            component="section"
            aria-label={title}
            sx={{ p: 1.5, flex: 1, minWidth: 0 }}
        >
            <Typography variant="subtitle2">{title}</Typography>
            <Typography variant="caption" color="text.secondary">
                {hint}
            </Typography>
            <Box>{children}</Box>
        </Paper>
    );
}

function FilterChips({
    regions,
    channels,
    onClear,
}: {
    regions: string[];
    channels: string[];
    onClear: (field: "region" | "channel") => void;
}): JSX.Element | null {
    if (!regions.length && !channels.length) return null;
    return (
        <Stack direction="row" useFlexGap sx={{ gap: 0.5, flexWrap: "wrap", maxWidth: 220 }}>
            {regions.length > 0 && (
                <Chip size="small" label={regions.join(", ")} onDelete={() => onClear("region")} />
            )}
            {channels.length > 0 && (
                <Chip
                    size="small"
                    label={channels.join(", ")}
                    onDelete={() => onClear("channel")}
                />
            )}
        </Stack>
    );
}
`;export{e as default};