var e=`import { Box, Button } from "@mui/material";
import { useMemo, useState, useSyncExternalStore, type JSX } from "react";

import {
    createServerDataSource,
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridFeatures,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { integer } from "../../data/d3-random";
import { GroupedServer, type OrderRow } from "./groupedServer";

// The server sends each group's total amount; \`aggregationFn\` marks the column as one to show.
const columns: GridColumnDef<OrderRow>[] = [
    numberColumn<OrderRow>("id", { header: "Order", size: 110, format: { useGrouping: false } }),
    textColumn<OrderRow>("customer", { size: 150 }),
    textColumn<OrderRow>("country", { size: 150 }),
    textColumn<OrderRow>("status", { size: 150 }),
    numberColumn<OrderRow>("amount", {
        format: { style: "currency", currency: "USD" },
        aggregationFn: "sum",
    }),
    dateColumn<OrderRow>("created", { format: { dateStyle: "medium", timeZone: "UTC" } }),
];

const LATENCIES = [
    { value: 0, label: "0 ms" },
    { value: 300, label: "300 ms" },
    { value: 1500, label: "1,500 ms" },
];
const FAILURES = [
    { value: "off", label: "Off" },
    { value: "next", label: "Next request" },
] as const;
const LAYOUTS = [
    { value: "pages", label: "Pages" },
    { value: "scroll", label: "Scroll" },
] as const;
type Layout = (typeof LAYOUTS)[number]["value"];
const FEATURES: Record<Layout, GridFeatures> = {
    pages: { pagination: true },
    scroll: { pagination: false },
};
const INITIAL_GROUPING = ["status"];
const PAGE_SIZES = [10, 25, 50];

/** JSON has no dates: an order's \`created\` string becomes a \`Date\` again; group rows have none. */
const mapResponse = (body: unknown) => {
    const { rows, rowCount } = body as {
        rows: (Omit<OrderRow, "created"> & { created?: string })[];
        rowCount: number;
    };
    return {
        rows: rows.map((r) =>
            r.created === undefined ? (r as OrderRow) : { ...r, created: new Date(r.created) },
        ),
        rowCount,
    };
};

/** Groups and their rows come from the server: one request per level a user opens. */
const createOrdersSource = (server: GroupedServer) =>
    createServerDataSource<OrderRow>({
        url: "/api/orders",
        fetcher: server.fetch,
        mapResponse,
        getRowId: (row) => String(row.id),
        getGroupKey: (row) => row.group,
        getChildrenCount: (row) => row.childrenCount ?? -1,
    });

export default function ServerGroupingDemo(): JSX.Element {
    const server = useMemo(() => new GroupedServer(), []);
    const source = useMemo(() => createOrdersSource(server), [server]);
    const stats = useSyncExternalStore(server.subscribe, server.getStats);
    const latency = useSyncExternalStore(server.subscribe, () => server.latencyMs);
    const failNext = useSyncExternalStore(server.subscribe, () => server.failNext);
    const [layout, setLayout] = useState<Layout>("pages");

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Latency"
                    value={latency}
                    options={LATENCIES}
                    onChange={(ms) => server.setLatency(ms)}
                />
                <Choices
                    label="Failures"
                    value={failNext ? "next" : "off"}
                    options={FAILURES}
                    onChange={(mode) => server.setFailNext(mode === "next")}
                />
                <Choices label="Layout" value={layout} options={LAYOUTS} onChange={setLayout} />
                <Button size="small" variant="outlined" onClick={() => source.refresh()}>
                    Refresh
                </Button>
                <ValueRow label="Requests" value={integer.format(stats.requests)} />
                <ValueRow label="Group requests" value={integer.format(stats.groupRequests)} />
                <ValueRow label="Failed" value={integer.format(stats.failed)} />
            </ControlBar>
            <Grid
                // Features are fixed when the grid builds its table.
                key={layout}
                dataSource={source}
                columns={columns}
                features={FEATURES[layout]}
                initialGrouping={INITIAL_GROUPING}
                initialPageSize={10}
                rowsPerPageOptions={PAGE_SIZES}
                height={560}
            />
        </Box>
    );
}
`;export{e as default};