var e=`import AddOutlined from "@mui/icons-material/AddOutlined";
import {
    Alert,
    Box,
    Button,
    Chip,
    LinearProgress,
    Stack,
    Tab,
    Tabs,
    Typography,
} from "@mui/material";
import {
    lazy,
    Suspense,
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
    type JSX,
} from "react";

import { csCZ, enUS, GridLocaleProvider } from "../../../../../index";
import type { AtlasModuleProps } from "../../contract";
import type { Order, OrderLine } from "./data/orderModel";
import {
    getLoadState,
    loadOrders,
    ordersSource,
    subscribeLoad,
    subscribeSaved,
} from "./data/ordersStore";
import { ordersWords } from "./i18n";
import OrdersGrid, { type OrdersFocus } from "./OrdersGrid";

const PivotView = lazy(() => import("./PivotView"));
const Insights = lazy(() => import("./Insights"));
const OrderEntryDialog = lazy(() => import("./OrderEntryDialog"));
const PrintOrder = lazy(() => import("./PrintOrder"));

type TabId = "orders" | "pivot" | "insights";
const TABS: readonly TabId[] = ["orders", "pivot", "insights"];

const tabOf = (value: unknown): TabId | null =>
    TABS.includes(value as TabId) ? (value as TabId) : null;

/** The link's focus: one order, one customer, one status or a named view. */
const focusOf = (params: AtlasModuleProps["params"]): OrdersFocus | null => {
    if (!params) return null;
    const orderId = Number(params.orderId);
    const customerId = Number(params.customerId);
    if (params.orderId !== undefined && Number.isInteger(orderId)) return { orderId };
    if (params.customerId !== undefined && Number.isInteger(customerId)) return { customerId };
    if (typeof params.status === "string") return { status: params.status };
    if (typeof params.view === "string") return { view: params.view };
    return null;
};

export default function OrdersView({
    workspace,
    params,
    state,
    onStateChange,
}: AtlasModuleProps): JSX.Element {
    const words = ordersWords(workspace.language);
    const { t } = words;
    const load = useSyncExternalStore(subscribeLoad, getLoadState);
    const [source, setSource] = useState(ordersSource);
    const [tab, setTab] = useState<TabId>(() => tabOf(params?.tab) ?? tabOf(state.tab) ?? "orders");
    const [entry, setEntry] = useState<
        { customerId: number; lines: readonly OrderLine[] } | null | false
    >(params?.action === "new" ? null : false);
    const [printing, setPrinting] = useState<Order | null>(null);
    const [count, setCount] = useState<number | null>(null);
    const focus = useMemo(() => focusOf(params), [params]);

    useEffect(() => {
        if (source) return;
        let live = true;
        loadOrders().then(
            (ds) => live && setSource(ds),
            () => {},
        );
        return () => {
            live = false;
        };
    }, [source]);

    // A new link names its tab, or opens the orders tab when it focuses an order.
    useEffect(() => {
        const next = tabOf(params?.tab) ?? (focusOf(params) ? "orders" : null);
        // oxlint-disable-next-line react/set-state-in-effect -- a link arriving while mounted moves the tab
        if (next) setTab(next);
        if (params?.action === "new") setEntry(null);
    }, [params]);

    useEffect(
        () => subscribeSaved((ids) => workspace.publish({ type: "order-changed", orderIds: ids })),
        [workspace],
    );

    const changeTab = (next: TabId) => {
        setTab(next);
        onStateChange({ ...state, tab: next });
    };
    const openEntry = useCallback(
        (from?: { customerId: number; lines: readonly OrderLine[] }) => setEntry(from ?? null),
        [setEntry],
    );
    const placed = useCallback(
        (order: Order) => {
            setEntry(false);
            setTab("orders");
            workspace.open({ module: "orders", params: { orderId: order.id } });
        },
        [setEntry, workspace],
    );

    const loading = !source || load.phase === "error";
    // Totals, pivots and new orders need every order; the grid shows the newest while they build.
    const partial = load.phase !== "ready";
    const progress = (
        <LoadPanel
            label={load.phase === "indexing" ? t.indexing : t.loading}
            done={load.done}
            total={load.total}
            format={words.int.format}
            inline={!loading}
        />
    );
    return (
        <GridLocaleProvider locale={workspace.language === "cs" ? csCZ : enUS}>
            <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 480 }}>
                <Stack
                    direction="row"
                    useFlexGap
                    sx={{ alignItems: "center", flexWrap: "wrap", gap: 1, px: 1, pt: 0.5 }}
                >
                    <Typography variant="h6" component="h1" sx={{ mr: 1 }}>
                        {t.title}
                    </Typography>
                    {count !== null && (
                        <Chip
                            size="small"
                            variant="outlined"
                            label={words.f("ordersCount", { n: count })}
                        />
                    )}
                    <Tabs
                        value={tab}
                        onChange={(_, next: TabId) => changeTab(next)}
                        variant="scrollable"
                        allowScrollButtonsMobile
                        sx={{ minHeight: 40, flex: "1 1 auto", minWidth: 0 }}
                    >
                        <Tab value="orders" label={t.tabOrders} sx={{ minHeight: 40 }} />
                        <Tab value="pivot" label={t.tabPivot} sx={{ minHeight: 40 }} />
                        <Tab value="insights" label={t.tabInsights} sx={{ minHeight: 40 }} />
                    </Tabs>
                    <Button
                        variant="contained"
                        size="small"
                        startIcon={<AddOutlined />}
                        disabled={partial}
                        onClick={() => openEntry()}
                    >
                        {t.newOrder}
                    </Button>
                </Stack>
                <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", p: 1 }}>
                    {load.phase === "error" ? (
                        <Alert severity="error">{\`\${t.loadFailed}: \${load.error ?? ""}\`}</Alert>
                    ) : loading || (partial && tab !== "orders") ? (
                        progress
                    ) : tab === "orders" ? (
                        <>
                            {partial && progress}
                            <OrdersGrid
                                source={source}
                                words={words}
                                workspace={workspace}
                                focus={focus}
                                state={state}
                                onStateChange={onStateChange}
                                onCount={setCount}
                                openEntry={openEntry}
                                openPrint={setPrinting}
                            />
                        </>
                    ) : (
                        <Suspense fallback={<LinearProgress />}>
                            {tab === "pivot" ? (
                                <PivotView source={source} words={words} workspace={workspace} />
                            ) : (
                                <Insights source={source} words={words} workspace={workspace} />
                            )}
                        </Suspense>
                    )}
                </Box>
                <Suspense fallback={null}>
                    {entry !== false && source && (
                        <OrderEntryDialog
                            words={words}
                            initial={entry}
                            onClose={() => setEntry(false)}
                            onPlaced={placed}
                            notify={workspace.notify}
                        />
                    )}
                    {printing && (
                        <PrintOrder
                            order={printing}
                            words={words}
                            onClose={() => setPrinting(null)}
                        />
                    )}
                </Suspense>
            </Box>
        </GridLocaleProvider>
    );
}

function LoadPanel({
    label,
    done,
    total,
    format,
    inline,
}: {
    label: string;
    done: number;
    total: number;
    format: (n: number) => string;
    /** A strip above the grid instead of a panel in place of it. */
    inline?: boolean;
}): JSX.Element {
    const percent = total ? (done / total) * 100 : 0;
    return (
        <Stack
            useFlexGap
            sx={
                inline
                    ? { gap: 0.5, pb: 1, width: "100%" }
                    : { gap: 1, maxWidth: 480, mx: "auto", mt: 8, width: "100%" }
            }
        >
            <Typography variant="body2" sx={{ display: "flex", justifyContent: "space-between" }}>
                <span>{label}</span>
                <span>{\`\${format(done)} / \${format(total)}\`}</span>
            </Typography>
            <LinearProgress variant="determinate" value={percent} aria-label={label} />
        </Stack>
    );
}
`;export{e as default};