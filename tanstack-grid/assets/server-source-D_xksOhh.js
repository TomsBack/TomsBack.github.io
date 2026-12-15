var e=`import { Box, Button } from "@mui/material";
import { useEffect, useMemo, useState, useSyncExternalStore, type JSX } from "react";

import {
    createServerDataSource,
    dateColumn,
    defaultMapPush,
    GridDataSourceCacheDefault,
    Grid,
    httpError,
    numberColumn,
    textColumn,
    type FacetsPage,
    type GridColumnDef,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { integer } from "../../data/d3-random";
import { FakeServer, STATUSES, type FailureMode, type Order } from "./fakeServer";

const columns: GridColumnDef<Order>[] = [
    numberColumn<Order>("id", { header: "Order", size: 110, format: { useGrouping: false } }),
    textColumn<Order>("customer", { size: 150, meta: { editable: true } }),
    textColumn<Order>("country", { size: 130 }),
    textColumn<Order>("status", {
        size: 130,
        meta: { editable: true, editorOptions: STATUSES },
    }),
    numberColumn<Order>("amount", {
        format: { style: "currency", currency: "USD" },
        meta: { editable: true },
    }),
    dateColumn<Order>("created", { format: { dateStyle: "medium", timeZone: "UTC" } }),
];

const LATENCIES = [
    { value: 0, label: "0 ms" },
    { value: 300, label: "300 ms" },
    { value: 1500, label: "1,500 ms" },
];
const FAILURES: { value: FailureMode; label: string }[] = [
    { value: "off", label: "Off" },
    { value: "next", label: "Next request" },
    { value: "rate", label: "20%" },
];
const FACET_MODES = [
    { value: "ok", label: "OK" },
    { value: "fail", label: "Fail" },
] as const;
const TOTALS = [
    { value: "known", label: "Known" },
    { value: "unknown", label: "Unknown" },
    { value: "estimated", label: "Estimated" },
] as const;
type Loading = "pages" | "scroll";
const LOADING: { value: Loading; label: string }[] = [
    { value: "pages", label: "Pages" },
    { value: "scroll", label: "Scroll" },
];
const BLOCK_SIZES = [
    { value: 100, label: "100" },
    { value: 1000, label: "1,000" },
];
const LIVE = [
    { value: 0, label: "Off" },
    { value: 1_000, label: "1 s" },
    { value: 200, label: "0.2 s" },
] as const;
type CacheMode = "source" | "grid" | "off";
const CACHES: { value: CacheMode; label: string }[] = [
    { value: "source", label: "Source" },
    { value: "grid", label: "Grid" },
    { value: "off", label: "Off" },
];
// One cache object for the page: a new one would start empty.
const GRID_CACHE = new GridDataSourceCacheDefault({ ttl: 60_000 });
const CACHE_OF: Record<CacheMode, GridDataSourceCacheDefault | null | undefined> = {
    source: undefined,
    grid: GRID_CACHE,
    off: null,
};

/** Pushed new orders carry \`created\` as JSON text too. */
const mapPush = (data: unknown) => {
    const message = defaultMapPush<Order>(data);
    return {
        ...message,
        changes: message.changes.map((c) =>
            c.type === "add" ? { ...c, row: { ...c.row, created: new Date(c.row.created) } } : c,
        ),
    };
};

const POLLING = [
    { value: 0, label: "Off" },
    { value: 2_000, label: "2 s" },
    { value: 10_000, label: "10 s" },
];
const HEADER_ACTIONS = { filter: "inline" } as const;
const PAGE_SIZES = [25, 50, 100];
const CARD_FIELDS = { title: "customer", subtitle: "status", fields: ["amount", "created", "id"] };

/** JSON has no dates: the response's \`created\` strings become \`Date\`s again; no total is \`-1\`. */
const mapResponse = (body: unknown) => {
    const { rows, rowCount, estimatedRowCount } = body as {
        rows: (Omit<Order, "created"> & { created: string })[];
        rowCount?: number;
        estimatedRowCount?: number;
    };
    return {
        rows: rows.map((r) => ({ ...r, created: new Date(r.created) })),
        rowCount: rowCount ?? -1,
        // Lays out the scrolled body to about the right length until the end is found.
        estimatedRowCount,
    };
};

/** Paging, sorting and filtering become GET requests to a fake HTTP server; saves are PATCH requests. */
const createOrdersSource = (server: FakeServer, blockSize: number) =>
    createServerDataSource<Order>({
        url: "/api/orders",
        updateUrl: "/api/orders",
        fetcher: server.fetch,
        mapResponse,
        blockSize,
        // Live changes from the server: a WebSocket or \`subscribeUrl\` (Server-Sent Events) in an app.
        pushTransport: server.pushTransport,
        mapPush,
        getRowId: (order) => String(order.id),
        getFacets: async (columnId, { search, signal }) => {
            const params = new URLSearchParams(search ? { search } : {});
            const response = await server.fetch(\`/api/orders/facets/\${columnId}?\${params}\`, {
                signal,
            });
            if (!response.ok) throw await httpError(response);
            return (await response.json()) as FacetsPage;
        },
    });

export default function ServerSourceDemo(): JSX.Element {
    const server = useMemo(() => new FakeServer(), []);
    const [blockSize, setBlockSize] = useState(100);
    const [loading, setLoading] = useState<Loading>("pages");
    const [poll, setPoll] = useState(0);
    const [cache, setCache] = useState<CacheMode>("source");
    const live = useSyncExternalStore(server.subscribe, () => server.liveMs);
    useEffect(() => () => server.setLive(0), [server]);
    const stats = useSyncExternalStore(server.subscribe, server.getStats);
    // Settings live on the server, so changing them keeps the source and the grid's state.
    const latency = useSyncExternalStore(server.subscribe, () => server.latencyMs);
    const failure = useSyncExternalStore(server.subscribe, () => server.failure);
    const failFacets = useSyncExternalStore(server.subscribe, () => server.failFacets);
    const withTotal = useSyncExternalStore(server.subscribe, () => server.withTotal);
    const withEstimate = useSyncExternalStore(server.subscribe, () => server.withEstimate);
    const [lastError, setLastError] = useState("None");
    // A new source per total and block size: neither its cache nor the grid's count carries over.
    const source = useMemo(
        () => createOrdersSource(server, blockSize),
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- withTotal lives on the server
        [server, blockSize, withTotal, withEstimate],
    );

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Total"
                    value={withTotal ? "known" : withEstimate ? "estimated" : "unknown"}
                    options={TOTALS}
                    onChange={(total) =>
                        server.setWithTotal(total === "known", total === "estimated")
                    }
                />
                <Choices label="Loading" value={loading} options={LOADING} onChange={setLoading} />
                <Choices
                    label="Block size"
                    value={blockSize}
                    options={BLOCK_SIZES}
                    onChange={setBlockSize}
                />
                <Choices
                    label="Latency"
                    value={latency}
                    options={LATENCIES}
                    onChange={(ms) => server.setLatency(ms)}
                />
                <Choices
                    label="Failures"
                    value={failure}
                    options={FAILURES}
                    onChange={(mode) => server.setFailure(mode)}
                />
                <Choices
                    label="Filter values"
                    value={failFacets ? "fail" : "ok"}
                    options={FACET_MODES}
                    onChange={(mode) => server.setFailFacets(mode === "fail")}
                />
                <Choices label="Polling" value={poll} options={POLLING} onChange={setPoll} />
                <Choices
                    label="Live changes"
                    value={live}
                    options={LIVE}
                    onChange={(ms) => server.setLive(ms)}
                />
                <Choices label="Cache" value={cache} options={CACHES} onChange={setCache} />
                <Button size="small" variant="outlined" onClick={() => source.refresh()}>
                    Refresh
                </Button>
                <ValueRow label="Requests" value={integer.format(stats.requests)} />
                <ValueRow label="Aborted" value={integer.format(stats.aborted)} />
                <ValueRow label="Failed" value={integer.format(stats.failed)} />
                <ValueRow label="Pushed" value={integer.format(stats.pushed)} />
                <ValueRow label="Last error" value={lastError} />
                <ValueRow
                    label="Last response"
                    value={stats.lastMs === null ? "None" : \`\${stats.lastMs} ms\`}
                />
            </ControlBar>
            <Grid
                // Pagination is fixed when the grid is built: a switch builds a new one.
                key={loading}
                dataSource={source}
                columns={columns}
                features={{ pagination: loading === "pages" }}
                initialPageSize={25}
                rowsPerPageOptions={PAGE_SIZES}
                headerActions={HEADER_ACTIONS}
                pollInterval={poll || undefined}
                dataSourceCache={CACHE_OF[cache]}
                flashOnUpdate
                onDataSourceError={(error, { kind }) =>
                    setLastError(
                        \`\${kind}: \${error instanceof Error ? error.message : String(error)}\`,
                    )
                }
                height={560}
                cardLayout="auto"
                cardFields={CARD_FIELDS}
            />
        </Box>
    );
}
`;export{e as default};