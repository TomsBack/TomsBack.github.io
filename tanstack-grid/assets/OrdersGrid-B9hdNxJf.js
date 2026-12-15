var e=`import ClearOutlined from "@mui/icons-material/ClearOutlined";
import { Box, Chip, Stack } from "@mui/material";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type JSX,
} from "react";

import {
    equals,
    Grid,
    inSet,
    matchRules,
    useGridApiRef,
    type ColumnarDataSource,
    type GridCellMenuItemId,
    type GridCellMenuParams,
    type GridMenuItem,
    type GridPaletteCommand,
    type GridRow,
    type PersistenceConfig,
} from "../../../../../index";
import type { AtlasModuleProps, AtlasWorkspace } from "../../contract";
import BulkBar from "./BulkBar";
import { orderColumns } from "./columns";
import { NEXT_STATUSES, orderNumber, type Order, type OrderLine } from "./data/orderModel";
import {
    changeOrders,
    orderId,
    replayChange,
    subscribeSaved,
    type BulkChange,
} from "./data/ordersStore";
import type { OrdersWords } from "./i18n";
import OrderDetail from "./OrderDetail";
import { OrdersContext, type OrdersContextValue } from "./ordersContext";
import SavedViews from "./SavedViews";
import { BUILT_IN_VIEWS, viewName, type OrdersView } from "./views";

export type OrdersFocus =
    | { orderId: number }
    | { customerId: number }
    | { status: string }
    | { view: string };

interface Props {
    source: ColumnarDataSource<Order>;
    words: OrdersWords;
    workspace: AtlasWorkspace;
    focus: OrdersFocus | null;
    state: AtlasModuleProps["state"];
    onStateChange: AtlasModuleProps["onStateChange"];
    onCount: (count: number) => void;
    openEntry: (from?: { customerId: number; lines: readonly OrderLine[] }) => void;
    openPrint: (order: Order) => void;
}

const FEATURES = {
    pagination: false,
    grouping: true,
    quickFilter: true,
    sidePanel: true,
    commandPalette: true,
} as const;
const INITIAL_SORTING = [{ id: "id", desc: true }];
const INITIAL_HIDDEN = { month: false, customerId: false, rep: false, lines: false };
const CHARTS = { dock: "floating" } as const;
const CARD_FIELDS = { title: "customer", subtitle: "id", fields: ["status", "total", "orderDate"] };
const PERSISTED = [
    "columnOrder",
    "columnVisibility",
    "columnPinning",
    "columnSizing",
    "sorting",
    "columnFilters",
    "grouping",
] as const;
// Filters a link adds; a new link or Clear replaces them.
const FOCUS_COLUMNS = new Set(["id", "customerId", "status"]);

const canExpand = (row: GridRow<Order>) => !row.getIsGrouped();
const renderDetail = (row: GridRow<Order>) => <OrderDetail order={row.original} />;

/** The 10,000,000 orders: grouped, filtered and edited in the columnar source's worker. */
export default function OrdersGrid({
    source,
    words,
    workspace,
    focus,
    state,
    onStateChange,
    onCount,
    openEntry,
    openPrint,
}: Props): JSX.Element {
    const { t } = words;
    const apiRef = useGridApiRef<Order>();
    const columns = useMemo(() => orderColumns(words, workspace), [words, workspace]);
    const [viewId, setViewId] = useState<string>(() =>
        typeof state.view === "string" ? state.view : "all",
    );
    const [focusLabel, setFocusLabel] = useState<string | null>(null);
    const [selectionTick, setSelectionTick] = useState(0);
    const [past, setPast] = useState<readonly BulkChange[]>([]);
    const [future, setFuture] = useState<readonly BulkChange[]>([]);

    // Module state is the grid's storage: the workspace saves it with its layout.
    const stateRef = useRef(state);
    useLayoutEffect(() => {
        stateRef.current = state;
    }, [state]);
    const persistence = useMemo<PersistenceConfig>(
        () => ({
            key: "grid",
            include: [...PERSISTED],
            storage: {
                get: (key) => {
                    const v = stateRef.current[key];
                    return typeof v === "string" ? v : null;
                },
                set: (key, value) => onStateChange({ ...stateRef.current, [key]: value }),
                remove: (key) => {
                    const { [key]: _, ...rest } = stateRef.current;
                    onStateChange(rest);
                },
            },
        }),
        [onStateChange],
    );

    useEffect(() => {
        onCount(source.rowCount);
        return source.onDataChanged?.(() => onCount(source.rowCount));
    }, [source, onCount]);

    const refresh = useCallback(() => apiRef.current?.refresh(), [apiRef]);

    // Changes from other modules: refetch what is on screen.
    const ownSaves = useRef(new Set<string>());
    useEffect(() => subscribeSaved((ids) => ids.forEach((id) => ownSaves.current.add(id))), []);
    useEffect(
        () =>
            workspace.subscribe("order-changed", (event) => {
                if (event.orderIds.every((id) => ownSaves.current.delete(id))) return;
                refresh();
            }),
        [workspace, refresh],
    );

    const applyView = useCallback(
        (view: OrdersView) => {
            apiRef.current?.restoreState(view.state);
            setViewId(view.id);
            setFocusLabel(null);
            onStateChange({ ...stateRef.current, view: view.id });
        },
        [apiRef, onStateChange],
    );

    const clearFocus = useCallback(() => {
        const api = apiRef.current;
        if (!api) return;
        api.restoreState({
            columnFilters: api.getState().columnFilters.filter((f) => !FOCUS_COLUMNS.has(f.id)),
        });
        setFocusLabel(null);
    }, [apiRef]);

    const focusOn = useCallback(
        (next: OrdersFocus) => {
            const api = apiRef.current;
            if (!api) return;
            if ("view" in next) {
                const view = BUILT_IN_VIEWS.find((v) => v.id === next.view);
                if (view) applyView(view);
                return;
            }
            const kept = api.getState().columnFilters.filter((f) => !FOCUS_COLUMNS.has(f.id));
            if ("orderId" in next) {
                const id = String(next.orderId);
                api.restoreState({
                    columnFilters: [
                        ...kept,
                        { id: "id", value: matchRules(equals("id", next.orderId)) },
                    ],
                    grouping: [],
                    detailPanelExpandedRowIds: new Set([id]),
                });
                setFocusLabel(words.f("orderFilter", { number: orderNumber(next.orderId) }));
            } else if ("customerId" in next) {
                api.restoreState({
                    columnFilters: [
                        ...kept,
                        {
                            id: "customerId",
                            value: matchRules(equals("customerId", next.customerId)),
                        },
                    ],
                });
                setFocusLabel(
                    words.f("customerFilter", {
                        code: \`C\${String(next.customerId).padStart(7, "0")}\`,
                    }),
                );
            } else {
                api.restoreState({
                    columnFilters: [...kept, { id: "status", value: inSet([next.status]) }],
                });
                setFocusLabel(words.v(next.status));
            }
        },
        [apiRef, applyView, words],
    );

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- a link arriving while mounted refocuses the grid and labels it
        if (focus) focusOn(focus);
    }, [focus, focusOn]);

    const record = useCallback(
        (change: BulkChange) => {
            setPast((p) => [...p.slice(-19), change]);
            setFuture([]);
            refresh();
            workspace.notify({
                text: words.f("changed", { label: change.label, n: change.updates.length }),
                tone: "success",
            });
        },
        [refresh, workspace, words],
    );

    const setStatus = useCallback(
        (orders: readonly Order[], status: Order["status"]) => {
            const allowed = orders.filter((o) => NEXT_STATUSES[o.status].includes(status));
            if (allowed.length === 0) {
                const from = Object.entries(NEXT_STATUSES)
                    .filter(([, next]) => next.includes(status))
                    .map(([s]) => words.v(s))
                    .join(", ");
                workspace.notify({ text: words.f("notAllowed", { from }), tone: "warning" });
                return;
            }
            const label = words.f("statusChange", { status: words.v(status) });
            void changeOrders(allowed, { status }, label).then(record, (err: Error) =>
                workspace.notify({ text: err.message, tone: "error" }),
            );
        },
        [record, workspace, words],
    );

    const undo = useCallback(() => {
        const change = past.at(-1);
        if (!change) return;
        void replayChange(change, false).then(() => {
            setPast((p) => p.slice(0, -1));
            setFuture((f) => [...f, change]);
            refresh();
            workspace.notify({ text: words.f("undone", { label: change.label }), tone: "info" });
        });
    }, [past, refresh, workspace, words]);

    const redo = useCallback(() => {
        const change = future.at(-1);
        if (!change) return;
        void replayChange(change, true).then(() => {
            setFuture((f) => f.slice(0, -1));
            setPast((p) => [...p, change]);
            refresh();
            workspace.notify({ text: words.f("redone", { label: change.label }), tone: "info" });
        });
    }, [future, refresh, workspace, words]);

    const context = useMemo<OrdersContextValue>(
        () => ({
            words,
            workspace,
            setStatus,
            openPrint,
            openEntry,
            refresh,
            focusCustomer: (customerId) => focusOn({ customerId }),
        }),
        [words, workspace, setStatus, openPrint, openEntry, refresh, focusOn],
    );

    const menuItems = useCallback(
        (
            params: GridCellMenuParams<Order>,
            defaults: GridMenuItem<GridCellMenuItemId>[],
        ): GridMenuItem<GridCellMenuItemId>[] => {
            const order = params.row.original;
            if (params.row.getIsGrouped() || !order.status) return defaults;
            const next = NEXT_STATUSES[order.status];
            return [
                {
                    id: "orders-move",
                    label: t.moveTo,
                    disabled: next.length === 0,
                    children: next.map((status) => ({
                        id: \`orders-move-\${status}\`,
                        label: words.v(status),
                        onClick: () => setStatus([order], status),
                    })),
                },
                { id: "orders-print", label: t.print, onClick: () => openPrint(order) },
                {
                    id: "orders-customer",
                    label: t.openCustomer,
                    onClick: () =>
                        workspace.open({
                            module: "customers",
                            params: { customerId: order.customerId },
                        }),
                },
                "divider",
                ...defaults,
            ];
        },
        [openPrint, setStatus, t, words, workspace],
    );

    const commands = useMemo<GridPaletteCommand[]>(
        () => [
            { id: "orders-new", label: t.newOrder, section: t.title, run: () => openEntry() },
            ...BUILT_IN_VIEWS.map((v) => ({
                id: \`orders-view-\${v.id}\`,
                label: viewName(v, t),
                section: t.views,
                run: () => applyView(v),
            })),
            {
                id: "orders-undo",
                label: t.undo,
                section: t.title,
                disabled: past.length === 0,
                run: undo,
            },
        ],
        [applyView, openEntry, past.length, t, undo],
    );

    const bumpSelection = useCallback(() => setSelectionTick((n) => n + 1), []);

    return (
        <OrdersContext value={context}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ alignItems: "center", flexWrap: "wrap", gap: 1, mb: 1 }}
            >
                <SavedViews
                    words={words}
                    current={viewId}
                    onApply={applyView}
                    capture={() => apiRef.current?.exportState() ?? {}}
                    notify={workspace.notify}
                />
                {focusLabel && (
                    <Chip
                        color="primary"
                        variant="outlined"
                        label={focusLabel}
                        onDelete={clearFocus}
                        deleteIcon={<ClearOutlined aria-label={t.clearFocus} />}
                    />
                )}
                <Box sx={{ flex: 1 }} />
                <BulkBar
                    apiRef={apiRef}
                    words={words}
                    tick={selectionTick}
                    onChange={record}
                    onStatus={setStatus}
                    canUndo={past.length > 0}
                    canRedo={future.length > 0}
                    onUndo={undo}
                    onRedo={redo}
                    notify={workspace.notify}
                />
            </Stack>
            <Box sx={{ flex: 1, minHeight: 360 }}>
                <Grid<Order>
                    aria-label={t.title}
                    apiRef={apiRef}
                    dataSource={source}
                    columns={columns}
                    features={FEATURES}
                    initialSorting={INITIAL_SORTING}
                    initialColumnVisibility={INITIAL_HIDDEN}
                    persistence={persistence}
                    renderDetailPanel={renderDetail}
                    getRowCanExpand={canExpand}
                    chartsIntegration={CHARTS}
                    cellSelection
                    getContextMenuItems={menuItems}
                    paletteCommands={commands}
                    onRowSelectionChange={bumpSelection}
                    onRowSelectionAllChange={bumpSelection}
                    cardLayout={600}
                    cardFields={CARD_FIELDS}
                    height="100%"
                />
            </Box>
        </OrdersContext>
    );
}

export { orderId };
`;export{e as default};