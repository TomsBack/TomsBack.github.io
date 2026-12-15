var e=`import { Box, Paper, useMediaQuery } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import {
    csCZ,
    enUS,
    Grid,
    inSet,
    useGridApiRef,
    type GridCellParams,
    type GridRowParams,
    type GridState,
} from "../../../../../index";
import type { AtlasWorkspace } from "../../contract";
import type { ShipmentFeed } from "./feed";
import { liveColumns } from "./liveColumns";
import { ShipmentDetail } from "./ShipmentDetail";
import type { Shipment, ShipmentStatus } from "./shipments";
import type { OpsText } from "./text";

export type LiveFilters = GridState["columnFilters"];

/** A request to show one shipment; \`nonce\` repeats a request for the same id. */
export interface ShipmentFocus {
    readonly id: string;
    readonly nonce: number;
}

const shipmentRowId = (s: Shipment) => s.id;
const FEATURES = { pagination: false, quickFilter: true, sidePanel: true } as const;
const PINNING = { start: ["id"], end: [] };
const CARD_FIELDS = {
    title: "id",
    subtitle: "partner",
    fields: ["status", "progress", "eta", "warehouse"],
};
export const NO_FILTERS: LiveFilters = [];

/** Column filters a link asks for: one warehouse, one status, or both. */
export const liveFiltersOf = (
    t: OpsText,
    warehouse: string | undefined,
    status: ShipmentStatus | undefined,
): LiveFilters => {
    const out: LiveFilters = [];
    if (warehouse) out.push({ id: "warehouse", value: inSet([warehouse]) });
    if (status) out.push({ id: "status", value: inSet([t.status[status]]) });
    return out;
};

export function LiveView({
    feed,
    t,
    language,
    workspace,
    filters,
    onFiltersChange,
    focus,
    shown,
}: {
    feed: ShipmentFeed;
    t: OpsText;
    language: "en" | "cs";
    workspace: AtlasWorkspace;
    filters: LiveFilters;
    onFiltersChange: (next: LiveFilters) => void;
    /**
     * A shipment to show: selected, its panel open and its cell focused once the view is shown.
     * The module clears filters that could hide it.
     */
    focus: ShipmentFocus | null;
    /** The view stays mounted behind other tabs, so it keeps its scroll, sorting and panels. */
    shown: boolean;
}): JSX.Element {
    const apiRef = useGridApiRef<Shipment>();
    // The grid takes the feed's shipments once; every later change arrives through updateRows.
    const [data] = useState(() => feed.snapshot());
    const columns = useMemo(() => liveColumns(t), [t]);
    const [search, setSearch] = useState("");
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    // The shipment the side pane shows: the last clicked row, or a focus request.
    const [detailId, setDetailId] = useState<string | null>(null);
    const tag = language === "cs" ? "cs-CZ" : "en-US";
    const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up("md"));

    // A new focus request selects the row and shows it in the pane in this render.
    const [seenFocus, setSeenFocus] = useState<ShipmentFocus | null>(null);
    if (focus !== seenFocus) {
        setSeenFocus(focus);
        if (focus && feed.find(focus.id)) {
            setSearch("");
            setSelection({ [focus.id]: true });
            setDetailId(focus.id);
        }
    }

    useEffect(() => {
        const api = apiRef.current;
        return api ? feed.attach(api) : undefined;
    }, [apiRef, feed]);

    // The cell takes focus once the view shows; each request is served once.
    const served = useRef(0);
    useEffect(() => {
        if (!focus || !shown || served.current === focus.nonce) return;
        served.current = focus.nonce;
        if (feed.find(focus.id)) apiRef.current?.setCellFocus(focus.id, "id");
        else workspace.notify({ text: t.notFound(focus.id), tone: "warning" });
    }, [focus, shown, feed, apiRef, workspace, t]);

    const changeSelection = useCallback(
        (next: GridState["rowSelection"]) => {
            setSelection(next);
            workspace.publish({
                type: "selection",
                module: "operations",
                entity: "shipment",
                ids: Object.keys(next),
            });
        },
        [workspace],
    );

    const showRow = useCallback((p: GridRowParams<Shipment>) => setDetailId(p.id), []);
    const onKey = useCallback((p: GridCellParams<Shipment>, event: KeyboardEvent) => {
        if (event.key !== "Enter" || p.field !== "id") return;
        event.preventDefault();
        setDetailId(p.row.id);
    }, []);

    return (
        <Box
            sx={{
                flex: 1,
                minHeight: 0,
                display: "flex",
                flexDirection: wide ? "row" : "column",
                gap: 1.5,
            }}
        >
            <Box
                sx={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 320,
                    display: "flex",
                    flexDirection: "column",
                }}
            >
                <Grid<Shipment>
                    data={data}
                    columns={columns}
                    getRowId={shipmentRowId}
                    apiRef={apiRef}
                    locale={language === "cs" ? csCZ : enUS}
                    aria-label={t.grid.live}
                    features={FEATURES}
                    height="100%"
                    density="compact"
                    initialColumnPinning={PINNING}
                    columnFilters={filters}
                    onColumnFiltersChange={onFiltersChange}
                    globalFilter={search}
                    onGlobalFilterChange={setSearch}
                    rowSelection={selection}
                    onRowSelectionChange={changeSelection}
                    onRowClick={showRow}
                    onCellKeyDown={onKey}
                    cardLayout={480}
                    cardFields={CARD_FIELDS}
                />
            </Box>
            {detailId && (
                <Paper
                    variant="outlined"
                    sx={{
                        flex: wide ? "0 0 360px" : "0 0 auto",
                        overflow: "auto",
                        maxHeight: wide ? undefined : 420,
                    }}
                >
                    <ShipmentDetail
                        id={detailId}
                        feed={feed}
                        t={t}
                        tag={tag}
                        workspace={workspace}
                        onClose={() => setDetailId(null)}
                    />
                </Paper>
            )}
        </Box>
    );
}
`;export{e as default};