var e=`import { Box, Tab, Tabs } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type JSX } from "react";

import "./purchasing.css";
import type { AtlasModuleProps } from "../../contract";
import { PRODUCT_COUNT, SUPPLIER_COUNT, WAREHOUSES } from "../../data/entities";
import { OrderBook, ROLES, type Role } from "./orders";
import { OrdersView, type OrderFocus } from "./OrdersView";
import { ReceivingPlans } from "./receiving";
import { ReceivingView } from "./ReceivingView";
import { ReorderBook } from "./reorderBook";
import { ReorderView, type ReorderScope } from "./ReorderView";
import { ScorecardView, type ScorePreset } from "./ScorecardView";
import type { StockLine } from "../../data/stock";
import { skuProduct } from "../../data/stock";
import { PURCHASING_TEXT } from "./text";

export type PurchasingTab = "reorder" | "orders" | "suppliers" | "receiving";
const TABS: readonly PurchasingTab[] = ["reorder", "orders", "suppliers", "receiving"];

const isTab = (v: unknown): v is PurchasingTab =>
    typeof v === "string" && TABS.includes(v as PurchasingTab);
const isRole = (v: unknown): v is Role => typeof v === "string" && ROLES.includes(v as Role);
const idBelow = (v: unknown, count: number): number | null => {
    const id = Number(v);
    return v !== undefined && Number.isInteger(id) && id >= 0 && id < count ? id : null;
};
const MAX_SCOPED_PRODUCTS = 100;

/** The suggestions a link names: \`productId\`, \`productIds\` or \`supplierId\`. */
function scopeOf(params: AtlasModuleProps["params"]): ReorderScope | null {
    const ids = (Array.isArray(params?.productIds) ? params.productIds : [params?.productId])
        .map((v) => idBelow(v, PRODUCT_COUNT))
        .filter((id) => id !== null)
        .slice(0, MAX_SCOPED_PRODUCTS);
    if (ids.length > 0) return { kind: "products", ids };
    const supplierId = idBelow(params?.supplierId, SUPPLIER_COUNT);
    return supplierId === null ? null : { kind: "supplier", id: supplierId };
}

export default function Purchasing({
    workspace,
    params,
    state,
    onStateChange,
}: AtlasModuleProps): JSX.Element {
    const theme = useTheme();
    const language = workspace.language;
    const t = PURCHASING_TEXT[language];
    const [reorder] = useState(() => new ReorderBook());
    const [orders] = useState(() => new OrderBook(Date.now()));
    const [plans] = useState(() => new ReceivingPlans());
    const [tab, setTab] = useState<PurchasingTab>(() => (isTab(state.tab) ? state.tab : "reorder"));
    const [role, setRole] = useState<Role>(() => (isRole(state.role) ? state.role : "buyer"));
    const [preset, setPreset] = useState<ScorePreset>(() =>
        state.preset === "spend" ? "spend" : "reliability",
    );
    const [warehouseId, setWarehouseId] = useState(() =>
        typeof state.warehouseId === "number" && WAREHOUSES[state.warehouseId]
            ? state.warehouseId
            : 2,
    );
    const [weekOffset, setWeekOffset] = useState(() =>
        typeof state.weekOffset === "number" ? state.weekOffset : 0,
    );
    const [scope, setScope] = useState<ReorderScope | null>(null);
    const [orderFocus, setOrderFocus] = useState<OrderFocus | null>(null);

    const showOrder = (id: string) => {
        setTab("orders");
        setOrderFocus((f) => ({ id, nonce: (f?.nonce ?? 0) + 1 }));
    };

    // A new link opens a product's stock, an order or a tab.
    const [linkParams, setLinkParams] = useState<AtlasModuleProps["params"]>(undefined);
    if (params !== linkParams) {
        setLinkParams(params);
        const linked = scopeOf(params);
        if (linked) {
            setTab("reorder");
            setScope(linked);
        } else if (typeof params?.orderId === "string") showOrder(params.orderId);
        else if (isTab(params?.tab)) setTab(params.tab);
    }

    // Inbound deliveries from operations land in stock.
    useEffect(
        () =>
            workspace.subscribe("stock-changed", (event) => {
                const product = skuProduct(event.sku);
                // \`onHand\` comes with the contract at the Atlas landing; older events lack it.
                const { onHand } = event as { onHand?: number };
                if (product !== null) reorder.receive(product, event.warehouseId, onHand);
            }),
        [workspace, reorder],
    );

    const create = (lines: StockLine[]) => {
        const created = orders.createFrom(lines, Date.now());
        reorder.ordered(lines);
        workspace.notify({
            text: t.reorder.created(created.length),
            tone: "success",
            action: { label: t.reorder.open, run: () => showOrder(created[0].id) },
        });
    };

    // The shell's callback may change every render: state goes out only when a value changed.
    const report = useEffectEvent((next: Record<string, unknown>) => onStateChange(next));
    const mounted = useRef(false);
    useEffect(() => {
        if (!mounted.current) {
            mounted.current = true;
            return;
        }
        report({ tab, role, preset, warehouseId, weekOffset });
    }, [tab, role, preset, warehouseId, weekOffset]);

    const colors = useMemo(
        () => ({ "--pur-over": alpha(theme.palette.error.main, 0.16) }),
        [theme],
    );

    return (
        <Box
            sx={{
                ...colors,
                height: "100%",
                minHeight: 560,
                // Short screens scroll the module rather than clip its lower controls.
                overflow: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                p: { xs: 1, sm: 2 },
            }}
        >
            <Tabs
                value={tab}
                onChange={(_, next: PurchasingTab) => setTab(next)}
                variant="scrollable"
                allowScrollButtonsMobile
                aria-label={t.grid.orders}
            >
                {TABS.map((id) => (
                    <Tab key={id} value={id} label={t.tabs[id]} id={\`pur-tab-\${id}\`} />
                ))}
            </Tabs>
            <Box
                role="tabpanel"
                aria-labelledby={\`pur-tab-\${tab}\`}
                sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
            >
                {tab === "reorder" && (
                    <ReorderView
                        book={reorder}
                        t={t}
                        language={language}
                        scope={scope}
                        onScopeClear={() => setScope(null)}
                        onCreate={create}
                    />
                )}
                {tab === "orders" && (
                    <OrdersView
                        orders={orders}
                        t={t}
                        language={language}
                        role={role}
                        onRole={setRole}
                        workspace={workspace}
                        focus={orderFocus}
                    />
                )}
                {tab === "suppliers" && (
                    <ScorecardView t={t} language={language} preset={preset} onPreset={setPreset} />
                )}
                {tab === "receiving" && (
                    <ReceivingView
                        plans={plans}
                        t={t}
                        language={language}
                        warehouseId={warehouseId}
                        onWarehouse={setWarehouseId}
                        weekOffset={weekOffset}
                        onWeekOffset={setWeekOffset}
                    />
                )}
            </Box>
        </Box>
    );
}
`;export{e as default};