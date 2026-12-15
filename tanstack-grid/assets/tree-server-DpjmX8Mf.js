var e=`import { Box, Button } from "@mui/material";
import { useMemo, useState, useSyncExternalStore, type JSX } from "react";

import {
    createServerDataSource,
    Grid,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridFeatures,
} from "../../../index";
import { integer } from "../../data/d3-random";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { type OrgNode, TreeServer } from "./treeServer";

const columns: GridColumnDef<OrgNode>[] = [
    textColumn<OrgNode>("name", { size: 280 }),
    textColumn<OrgNode>("role", { size: 130 }),
    textColumn<OrgNode>("location", { size: 120 }),
    numberColumn<OrgNode>("headcount", { header: "People", size: 110 }),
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
    pages: { pagination: true, selectionColumn: false, quickFilter: true },
    scroll: { pagination: false, selectionColumn: false, quickFilter: true },
};
const PAGE_SIZES = [10, 25, 50];

/** Each level comes from the server when its parent opens: \`groupKeys\` names the parent. */
const createOrgSource = (server: TreeServer) =>
    createServerDataSource<OrgNode>({
        url: "/api/org",
        fetcher: server.fetch,
        getRowId: (row) => row.id,
        getGroupKey: (row) => row.key,
        getChildrenCount: (row) => row.childrenCount,
    });

export default function TreeServerDemo(): JSX.Element {
    const server = useMemo(() => new TreeServer(), []);
    const source = useMemo(() => createOrgSource(server), [server]);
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
                <ValueRow label="Child requests" value={integer.format(stats.childRequests)} />
                <ValueRow label="Aborted" value={integer.format(stats.aborted)} />
                <ValueRow label="Failed" value={integer.format(stats.failed)} />
            </ControlBar>
            <Grid
                // Features are fixed when the grid builds its table.
                key={layout}
                dataSource={source}
                treeData
                columns={columns}
                features={FEATURES[layout]}
                initialPageSize={10}
                rowsPerPageOptions={PAGE_SIZES}
                height={560}
            />
        </Box>
    );
}
`;export{e as default};