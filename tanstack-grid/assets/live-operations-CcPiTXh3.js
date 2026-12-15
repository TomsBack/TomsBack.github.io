var e=`import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import {
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type JSX,
    type RefObject,
} from "react";

import {
    createServerDataSource,
    dateColumn,
    defaultMapPush,
    Grid,
    GridDataSourceCacheDefault,
    gridFilterModelSelector,
    gridRowCountSelector,
    gridRowSelectionCountSelector,
    gridRowsLookupSelector,
    gridSortModelSelector,
    httpError,
    numberColumn,
    textColumn,
    useGridSelector,
    type FacetsPage,
    type GridApi,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { integer } from "../../data/d3-random";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { fetchEventStream } from "./eventStream";
import { OpsServer, type FleetTotals, type Instance } from "./opsServer";

type Filters = GridState["columnFilters"];

const STATUS_COLOR = { Healthy: "success", Degraded: "warning", Down: "error" } as const;
const statusChip = (status: string) => (
    <Chip
        size="small"
        variant="outlined"
        label={status}
        color={STATUS_COLOR[status as keyof typeof STATUS_COLOR] ?? "default"}
    />
);

const columns: GridColumnDef<Instance>[] = [
    textColumn<Instance>("id", { header: "Instance", size: 120 }),
    textColumn<Instance>("service", { size: 120 }),
    textColumn<Instance>("region", { size: 120 }),
    textColumn<Instance>("status", {
        size: 130,
        cell: (c) => (c.row.id === TOTALS_ID ? c.getValue() : statusChip(c.getValue())),
    }),
    numberColumn<Instance>("latency", {
        header: "p95 latency",
        size: 130,
        locale: "en-US",
        format: { style: "unit", unit: "millisecond", unitDisplay: "short" },
    }),
    numberColumn<Instance>("errors", {
        header: "Error rate",
        size: 120,
        locale: "en-US",
        format: { style: "percent", maximumFractionDigits: 1 },
    }),
    numberColumn<Instance>("requests", { header: "Requests/s", size: 120, locale: "en-US" }),
    dateColumn<Instance>("updated", {
        size: 140,
        locale: "en-US",
        format: { timeStyle: "medium", timeZone: "UTC" },
    }),
];

const TOTALS_ID = "Fleet";
/** The fleet as one row, so the totals grid lines up under the instances' columns. */
const totalsRow = (t: FleetTotals): Instance => ({
    id: TOTALS_ID,
    service: \`\${integer.format(t.instances)} total\`,
    region: "",
    status: \`\${integer.format(t.down)} down\`,
    latency: t.latency,
    errors: t.errors,
    requests: t.requests,
    updated: t.updated,
});

const withDates = <R extends Partial<Instance>>(row: R): R =>
    row.updated === undefined ? row : { ...row, updated: new Date(String(row.updated)) };

/** JSON has no dates: \`updated\` comes back as text, in pages and in pushed changes. */
const mapResponse = (body: unknown) => {
    const { rows, rowCount } = body as { rows: Instance[]; rowCount: number };
    return { rows: rows.map(withDates), rowCount };
};
const mapPush = (data: unknown) => {
    const message = defaultMapPush<Instance>(data);
    return {
        ...message,
        changes: message.changes.map((c) =>
            c.type === "update"
                ? { ...c, values: c.values && withDates(c.values) }
                : c.type === "add"
                  ? { ...c, row: withDates(c.row) }
                  : c,
        ),
    };
};

const createOpsSource = (server: OpsServer) =>
    createServerDataSource<Instance>({
        url: "/api/ops",
        fetcher: server.fetch,
        mapResponse,
        // A real app passes \`subscribeUrl\` (EventSource); this stream comes through \`fetch\`.
        pushTransport: fetchEventStream("/api/ops/stream", server.fetch),
        mapPush,
        getRowId: (row) => row.id,
        getFacets: async (columnId, { signal }) => {
            const response = await server.fetch(\`/api/ops/facets/\${columnId}\`, { signal });
            if (!response.ok) throw await httpError(response);
            return (await response.json()) as FacetsPage;
        },
    });

const LIVE = [
    { value: 0, label: "Paused" },
    { value: 1000, label: "1 s" },
    { value: 100, label: "0.1 s" },
] as const;

type Show = "all" | "unhealthy" | "down" | "custom";
const SHOW: { value: Show; label: string }[] = [
    { value: "all", label: "All" },
    { value: "unhealthy", label: "Not healthy" },
    { value: "down", label: "Down" },
];
const statusFilter = (...statuses: string[]): Filters => [
    { id: "status", value: { selected: new Set(statuses) } },
];
const PRESETS: Record<Exclude<Show, "custom">, Filters> = {
    all: [],
    unhealthy: statusFilter("Degraded", "Down"),
    down: statusFilter("Down"),
};
const showOf = (filters: Filters): Show => {
    if (filters.length === 0) return "all";
    const [only] = filters;
    const selected = (only.value as { selected?: Set<string> } | undefined)?.selected;
    if (filters.length > 1 || only.id !== "status" || !selected) return "custom";
    const key = [...selected].sort().join();
    return key === "Degraded,Down" ? "unhealthy" : key === "Down" ? "down" : "custom";
};

type CacheMode = "source" | "grid" | "off";
const CACHES: { value: CacheMode; label: string }[] = [
    { value: "source", label: "Source" },
    { value: "grid", label: "Grid" },
    { value: "off", label: "Off" },
];
// One cache for the page: a fresh one would start empty.
const GRID_CACHE = new GridDataSourceCacheDefault({ ttl: 60_000 });
const CACHE_OF: Record<CacheMode, GridDataSourceCacheDefault | null | undefined> = {
    source: undefined,
    grid: GRID_CACHE,
    off: null,
};

const FEATURES = { selectionColumn: false } as const;
const TOTALS_FEATURES = {
    selectionColumn: false,
    pagination: false,
    toolbar: false,
    groupingZone: false,
} as const;
const PAGE_SIZES = [25, 50, 100];
const NAMES = new Map(columns.map((c) => [c.id!, String(c.header ?? c.id)]));
const names = (ids: readonly string[]) =>
    ids.length ? ids.map((id) => NAMES.get(id) ?? id).join(", ") : "None";

/** What the instances grid holds now, read through selectors: no props, no extra state. */
function Summary({ apiRef }: { apiRef: RefObject<GridApi<Instance> | null> }) {
    const matching = useGridSelector(apiRef, gridRowCountSelector);
    const selected = useGridSelector(apiRef, gridRowSelectionCountSelector);
    const sorting = useGridSelector(apiRef, gridSortModelSelector);
    const filters = useGridSelector(apiRef, gridFilterModelSelector);
    const loaded = useGridSelector(apiRef, gridRowsLookupSelector);
    const onScreen = useMemo(() => {
        let down = 0;
        let slowest = 0;
        for (const row of Object.values(loaded) as Instance[]) {
            if (row.status === "Down") down++;
            slowest = Math.max(slowest, row.latency);
        }
        return { down, slowest };
    }, [loaded]);
    return (
        <Stack component="section" aria-label="Summary" useFlexGap sx={{ gap: 0.5, minWidth: 220 }}>
            <Typography variant="subtitle2" component="h2">
                Summary
            </Typography>
            <ValueRow label="Matching" value={integer.format(matching)} />
            <ValueRow label="Selected" value={integer.format(selected)} />
            <ValueRow label="Filtered by" value={names(filters.map((f) => f.id))} />
            <ValueRow label="Sorted by" value={names(sorting.map((s) => s.id))} />
            <ValueRow label="Down on page" value={integer.format(onScreen.down)} />
            <ValueRow label="Slowest on page" value={\`\${integer.format(onScreen.slowest)} ms\`} />
        </Stack>
    );
}

export default function LiveOperationsDemo(): JSX.Element {
    const server = useMemo(() => new OpsServer(), []);
    const source = useMemo(() => createOpsSource(server), [server]);
    const apiRef = useRef<GridApi<Instance>>(null);
    const [filters, setFilters] = useState<Filters>(PRESETS.all);
    const [cache, setCache] = useState<CacheMode>("source");
    const live = useSyncExternalStore(server.subscribe, () => server.liveMs);
    const stats = useSyncExternalStore(server.subscribe, server.getStats);
    const totals = useSyncExternalStore(server.subscribe, server.getTotals);
    const totalsRows = useMemo(() => [totalsRow(totals)], [totals]);
    const aligned = useMemo(() => [apiRef], []);
    useEffect(() => {
        server.setLive(1000);
        return () => server.setLive(0);
    }, [server]);

    const restart = () => void server.fetch("/api/ops/restart", { method: "POST" });

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Show"
                    value={showOf(filters)}
                    options={SHOW}
                    onChange={(show) => show !== "custom" && setFilters(PRESETS[show])}
                />
                <Choices
                    label="Changes"
                    value={live}
                    options={LIVE}
                    onChange={(ms) => server.setLive(ms)}
                />
                <Choices label="Cache" value={cache} options={CACHES} onChange={setCache} />
                <Button size="small" variant="outlined" color="error" onClick={restart}>
                    Restart down instances
                </Button>
                <Button size="small" onClick={() => server.dropStreams()}>
                    Drop stream
                </Button>
            </ControlBar>
            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 3, mb: 1.5 }}>
                <ValueRow label="Stream" value={stats.streams > 0 ? "Connected" : "Reconnecting"} />
                <ValueRow label="Requests" value={integer.format(stats.requests)} />
                <ValueRow label="Pushed" value={integer.format(stats.pushed)} />
            </Stack>
            <Stack direction={{ xs: "column", lg: "row" }} useFlexGap sx={{ gap: 2 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Grid
                        aria-label="Instances"
                        apiRef={apiRef}
                        dataSource={source}
                        columns={columns}
                        columnFilters={filters}
                        onColumnFiltersChange={setFilters}
                        dataSourceCache={CACHE_OF[cache]}
                        flashOnUpdate
                        features={FEATURES}
                        initialPageSize={25}
                        rowsPerPageOptions={PAGE_SIZES}
                        height={520}
                    />
                    <Grid
                        aria-label="Fleet totals"
                        data={totalsRows}
                        columns={columns}
                        getRowId={(row) => row.id}
                        alignedGrids={aligned}
                        features={TOTALS_FEATURES}
                        height={100}
                    />
                </Box>
                <Summary apiRef={apiRef} />
            </Stack>
        </Box>
    );
}
`;export{e as default};