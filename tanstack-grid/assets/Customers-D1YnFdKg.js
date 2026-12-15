var e=`import CloudDoneIcon from "@mui/icons-material/CloudDoneOutlined";
import CloudOffIcon from "@mui/icons-material/CloudOffOutlined";
import CloudSyncIcon from "@mui/icons-material/CloudSyncOutlined";
import ListIcon from "@mui/icons-material/ViewListOutlined";
import TreeIcon from "@mui/icons-material/AccountTreeOutlined";
import {
    Box,
    Button,
    Chip,
    FormControlLabel,
    Stack,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type JSX } from "react";
import {
    currencyColumn,
    dateColumn,
    equals,
    Grid,
    inSet,
    matchRules,
    numberColumn,
    ratingColumn,
    statusColumn,
    textColumn,
    type FilterResult,
    type GridColumnDef,
    type GridState,
} from "../../../../../index";
import type { AtlasModuleProps } from "../../contract";
import { SEGMENTS } from "../../data/entities";
import { languageTag } from "../../shell/language";
import { CustomerPanel } from "./CustomerPanel";
import { type CustomerRow, OWNERS, STATUSES } from "./customerRow";
import {
    customerServer,
    customerSource,
    regionTotals,
    type RegionTotal,
    subscribeRequests,
} from "./customerSource";
import { customersText } from "./customersText";
import "../home/home.css";

type Filters = GridState["columnFilters"];
type View = "list" | "region";

const STATUS_COLORS = { Active: "success", "On hold": "warning", Closed: "default" } as const;
const HEADER_ACTIONS = { filter: "inline" } as const;
const FEATURES = { quickFilter: true, pagination: false, find: true } as const;
const PINNING = { start: ["code", "name"], end: [] };
const REGION_GROUPS = ["region", "country"];
const NO_GROUPS: string[] = [];
const CARD_FIELDS = {
    title: "name",
    subtitle: "company",
    fields: ["code", "country", "balance", "status"],
};
const getRowId = (c: CustomerRow) => String(c.id);
const panelHeight = () => 340;

const notNegative = (value: unknown) =>
    typeof value === "number" && value >= 0 ? null : "0 or more";

/** The segment chip to show pressed, from the segment column's filter. */
const segmentOf = (filters: Filters): string => {
    const f = filters.find((x) => x.id === "segment")?.value as FilterResult | undefined;
    return f && !f.rules && f.selected?.size === 1 ? [...f.selected][0] : "all";
};

const withSegment = (filters: Filters, segment: string): Filters => {
    const others = filters.filter((f) => f.id !== "segment");
    return segment === "all" ? others : [...others, { id: "segment", value: inSet([segment]) }];
};

/** A link's customer shows alone, through a filter on its code the user can clear. */
const withCustomer = (filters: Filters, id: number): Filters => [
    ...filters.filter((f) => f.id !== "code"),
    { id: "code", value: matchRules(equals("code", \`C\${String(id).padStart(7, "0")}\`)) },
];

/** A pinned row of one region's totals: the other fields stay empty. */
const totalsRow = (t: RegionTotal, label: string, count: string, at: number): CustomerRow =>
    ({
        id: -1 - at,
        name: label,
        company: count,
        region: t.region,
        creditLimit: t.creditLimit,
        balance: t.balance,
        orders: t.orders,
    }) as CustomerRow;

/** The offline queue's state as one string, so the badge renders only when it changes. */
const useSyncState = () =>
    useSyncExternalStore(
        (cb) => {
            const offs = [customerSource.offline?.subscribe(cb), customerServer.subscribe(cb)];
            return () => offs.forEach((off) => off?.());
        },
        () => {
            const s = customerSource.offline?.status();
            return \`\${customerServer.state.online}|\${s?.waiting ?? 0}|\${s?.syncing ?? false}|\${s?.conflicts.length ?? 0}\`;
        },
    );

/** 1,000,000 customers from IndexedDB: filters, a region tree, edits that sync, and a panel each. */
export default function Customers({
    workspace,
    params,
    state,
    onStateChange,
}: AtlasModuleProps): JSX.Element {
    const { language } = workspace;
    const text = customersText(language);
    const tag = languageTag(language);
    const [view, setView] = useState<View>(() =>
        (params?.view ?? state.view) === "region" ? "region" : "list",
    );
    const [filters, setFilters] = useState<Filters>(() => {
        const segment = typeof state.segment === "string" ? state.segment : "all";
        const id = typeof params?.customerId === "number" ? params.customerId : null;
        const start = withSegment([], segment);
        return id === null ? start : withCustomer(start, id);
    });
    const [panels, setPanels] = useState<ReadonlySet<string>>(() =>
        typeof params?.customerId === "number" ? new Set([String(params.customerId)]) : new Set(),
    );
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    const [totals, setTotals] = useState<RegionTotal[]>([]);
    const [sorting, setSorting] = useState<GridState["sorting"]>(() =>
        Array.isArray(state.sorting) ? (state.sorting as GridState["sorting"]) : [],
    );

    // A new link (search, another module) focuses its customer, or switches the view.
    const [seen, setSeen] = useState(params);
    if (params !== seen) {
        setSeen(params);
        if (typeof params?.customerId === "number") {
            setFilters((f) => withCustomer(f, params.customerId as number));
            setPanels(new Set([String(params.customerId)]));
            setView("list");
        } else if (params?.view === "region" || params?.view === "list") {
            setView(params.view);
        }
    }

    const segment = segmentOf(filters);

    const save = useCallback(
        (change: Record<string, unknown>) =>
            onStateChange({ ...state, view, segment, sorting, ...change }),
        [onStateChange, segment, sorting, state, view],
    );

    // Region totals of the rows the filters keep, for the pinned rows under the list.
    useEffect(() => {
        if (view !== "list") return;
        let controller = new AbortController();
        const refresh = () => {
            controller.abort();
            controller = new AbortController();
            regionTotals(controller.signal).then(setTotals, () => {});
        };
        refresh();
        const offs = [subscribeRequests(refresh), customerSource.offline?.subscribe(refresh)];
        return () => {
            controller.abort();
            offs.forEach((off) => off?.());
        };
    }, [view]);

    const sync = useSyncState();
    const [online, waiting, syncing, conflicts] = sync.split("|");
    const waitingCount = Number(waiting);

    useEffect(() => {
        const ids = Object.keys(selection)
            .filter((id) => selection[id])
            .map(Number)
            .filter((n) => n >= 0);
        workspace.publish({ type: "selection", module: "customers", entity: "customer", ids });
    }, [selection, workspace]);

    const regionLabel = useCallback((r: string) => text.regions[r] ?? r, [text]);

    const columns = useMemo<GridColumnDef<CustomerRow>[]>(
        () => [
            numberColumn<CustomerRow>("id", { header: "ID", size: 90, meta: { footer: "count" } }),
            textColumn<CustomerRow>("code", { header: text.code, size: 112 }),
            textColumn<CustomerRow>("name", { header: text.name, size: 170 }),
            textColumn<CustomerRow>("company", { header: text.company, size: 180 }),
            statusColumn<CustomerRow>("segment", {
                header: text.segment,
                size: 150,
                labels: text.segments,
                colors: {
                    Enterprise: "primary",
                    "Public sector": "warning",
                    "Small business": "info",
                },
            }),
            textColumn<CustomerRow>("country", { header: text.country, size: 130 }),
            statusColumn<CustomerRow>("region", {
                header: text.region,
                size: 150,
                labels: text.regions,
            }),
            dateColumn<CustomerRow>("since", { header: text.since, size: 140 }),
            currencyColumn<CustomerRow>("creditLimit", {
                header: text.creditLimit,
                size: 140,
                format: { maximumFractionDigits: 0 },
                aggregationFn: "sum",
                meta: { editable: true, validate: notNegative, footer: "sum" },
            }),
            currencyColumn<CustomerRow>("balance", {
                header: text.balance,
                size: 140,
                format: { maximumFractionDigits: 0 },
                aggregationFn: "sum",
                meta: { footer: "sum" },
            }),
            numberColumn<CustomerRow>("orders", {
                header: text.orders,
                size: 110,
                aggregationFn: "sum",
                meta: { footer: "sum" },
            }),
            dateColumn<CustomerRow>("lastOrder", { header: text.lastOrder, size: 150 }),
            statusColumn<CustomerRow>("status", {
                header: text.status,
                size: 130,
                colors: STATUS_COLORS,
                labels: text.statuses,
                meta: { editable: true, editor: "select", editorOptions: [...STATUSES] },
            }),
            textColumn<CustomerRow>("owner", {
                header: text.owner,
                size: 160,
                meta: { editable: true, editor: "select", editorOptions: [...OWNERS] },
            }),
            ratingColumn<CustomerRow>("rating", {
                header: text.rating,
                size: 130,
                meta: { editable: true },
            }),
            textColumn<CustomerRow>("email", {
                header: text.email,
                size: 260,
                meta: { editable: true },
            }),
        ],
        [text],
    );

    const pinnedRows = useMemo(
        () =>
            view === "list" && totals.length > 0
                ? {
                      bottom: totals.map((t, i) =>
                          totalsRow(
                              t,
                              text.regionTotal(regionLabel(t.region)),
                              text.customersCount(t.customers.toLocaleString(tag)),
                              i,
                          ),
                      ),
                  }
                : undefined,
        [regionLabel, tag, text, totals, view],
    );

    const renderPanel = useCallback(
        (row: { original: CustomerRow }) => (
            <CustomerPanel row={row.original} workspace={workspace} />
        ),
        [workspace],
    );
    const canExpand = useCallback((row: { original: CustomerRow }) => row.original.id >= 0, []);

    const selectedIds = Object.keys(selection).filter((id) => selection[id]);

    return (
        <Box
            sx={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                minHeight: 0,
                p: { xs: 1, sm: 1.5 },
                gap: 1,
            }}
        >
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}
            >
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={view}
                    aria-label={text.view}
                    onChange={(_, next: View | null) => {
                        if (!next) return;
                        setView(next);
                        save({ view: next });
                    }}
                >
                    <ToggleButton value="list" sx={{ gap: 0.5 }}>
                        <ListIcon fontSize="small" />
                        {text.list}
                    </ToggleButton>
                    <ToggleButton value="region" sx={{ gap: 0.5 }}>
                        <TreeIcon fontSize="small" />
                        {text.byRegion}
                    </ToggleButton>
                </ToggleButtonGroup>
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={segment}
                    aria-label={text.segment}
                    onChange={(_, next: string | null) => {
                        if (next === null) return;
                        setFilters((f) => withSegment(f, next));
                        save({ segment: next });
                    }}
                    sx={{ flexWrap: "wrap" }}
                >
                    <ToggleButton value="all">{text.allSegments}</ToggleButton>
                    {SEGMENTS.map((s) => (
                        <ToggleButton key={s} value={s}>
                            {text.segments[s]}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <Box sx={{ flex: 1 }} />
                {selectedIds.length > 0 && (
                    <Button
                        size="small"
                        onClick={() =>
                            workspace.open({
                                module: "orders",
                                params: { customerId: Number(selectedIds[0]) },
                            })
                        }
                    >
                        {\`\${text.openOrdersOfSelected} (\${text.selected(selectedIds.length)})\`}
                    </Button>
                )}
                <Tooltip title={conflicts !== "0" ? text.conflicts(Number(conflicts)) : ""}>
                    <Chip
                        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI text that announces its changes
                        role="status"
                        aria-live="polite"
                        variant="outlined"
                        color={online === "false" || waitingCount > 0 ? "warning" : "success"}
                        icon={
                            syncing === "true" ? (
                                <CloudSyncIcon />
                            ) : online === "false" ? (
                                <CloudOffIcon />
                            ) : (
                                <CloudDoneIcon />
                            )
                        }
                        label={
                            syncing === "true"
                                ? text.syncing
                                : waitingCount > 0
                                  ? text.unsynced(waitingCount)
                                  : text.synced
                        }
                    />
                </Tooltip>
                {waitingCount > 0 && online === "true" && (
                    <Button size="small" onClick={() => void customerSource.offline?.syncNow()}>
                        {text.syncNow}
                    </Button>
                )}
                <FormControlLabel
                    control={
                        <Switch
                            size="small"
                            checked={online === "false"}
                            onChange={(e) => {
                                customerServer.setOnline(!e.target.checked);
                                workspace.notify({
                                    text: e.target.checked ? text.nowOffline : text.nowOnline,
                                    tone: e.target.checked ? "warning" : "success",
                                });
                                if (!e.target.checked) void customerSource.offline?.syncNow();
                            }}
                        />
                    }
                    label={text.offline}
                />
            </Stack>
            <Box sx={{ flex: 1, minHeight: 360, display: "flex", flexDirection: "column" }}>
                <Grid
                    dataSource={customerSource}
                    columns={columns}
                    aria-label={text.grid}
                    getRowId={getRowId}
                    // Plain rows: scrolling a million rows with five editable columns stays under 50 ms a frame.
                    plainCells
                    features={FEATURES}
                    headerActions={HEADER_ACTIONS}
                    columnFilters={filters}
                    onColumnFiltersChange={setFilters}
                    sorting={sorting}
                    onSortingChange={(next) => {
                        setSorting(next);
                        save({ sorting: next });
                    }}
                    grouping={view === "region" ? REGION_GROUPS : NO_GROUPS}
                    onGroupingChange={(next) => {
                        const v: View = next.length > 0 ? "region" : "list";
                        setView(v);
                        save({ view: v });
                    }}
                    initialColumnPinning={PINNING}
                    initialColumnVisibility={{ id: false }}
                    rowSelection={selection}
                    onRowSelectionChange={setSelection}
                    pinnedRows={pinnedRows}
                    isPinnedRowSelectable={() => false}
                    renderDetailPanel={renderPanel}
                    getDetailPanelHeight={panelHeight}
                    getRowCanExpand={canExpand}
                    detailPanelExpandedRowIds={panels}
                    onDetailPanelExpandedRowIdsChange={setPanels}
                    cardLayout="auto"
                    cardFields={CARD_FIELDS}
                    height="100%"
                />
            </Box>
        </Box>
    );
}
`;export{e as default};