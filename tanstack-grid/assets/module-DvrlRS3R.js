var e=`import ReceiptLongOutlined from "@mui/icons-material/ReceiptLongOutlined";

import type { AtlasModule, AtlasSearchHit } from "../../contract";
import { CUSTOMER_COUNT, customer } from "../../data/entities";
import { orderNumber, parseOrderNumber, STATUSES } from "./data/orderModel";

// The orders count without loading the data: \`?rows=N\` shrinks it, as the store reads it.
const orderCount = (): number => {
    const rows = Number(new URLSearchParams(globalThis.location?.search ?? "").get("rows"));
    return Number.isInteger(rows) && rows > 0 ? rows : 10_000_000;
};

const CUSTOMER_CODE = /^\\s*c\\s?0*(\\d{1,7})\\s*$/i;

async function search(query: string, signal: AbortSignal): Promise<readonly AtlasSearchHit[]> {
    const hits: AtlasSearchHit[] = [];
    const text = query.trim();
    if (!text || signal.aborted) return hits;
    const id = parseOrderNumber(text);
    if (id !== null && id <= orderCount())
        hits.push({
            title: orderNumber(id),
            subtitle: "Order",
            link: { module: "orders", params: { orderId: id } },
        });
    const code = CUSTOMER_CODE.exec(text);
    const customerId = code ? Number(code[1]) : id;
    if (customerId !== null && customerId < CUSTOMER_COUNT) {
        const c = customer(customerId);
        hits.push({
            title: \`Orders of \${c.name}\`,
            subtitle: \`\${c.code}, \${c.country}\`,
            link: { module: "orders", params: { customerId } },
        });
    }
    const lower = text.toLowerCase();
    for (const status of STATUSES)
        if (lower.length >= 3 && status.toLowerCase().startsWith(lower))
            hits.push({
                title: \`Orders: \${status}\`,
                subtitle: "Status",
                link: { module: "orders", params: { status } },
            });
    return hits;
}

export const module: AtlasModule = {
    id: "orders",
    title: "Orders",
    description: "Every sales order: groups, pivots, charts and bulk changes",
    icon: ReceiptLongOutlined,
    order: 20,
    load: () => import("./OrdersView"),
    urlKeys: ["tab", "view", "orderId", "customerId", "status"],
    search,
    commands: [
        {
            id: "orders.new",
            title: "New order",
            keywords: ["order", "create", "entry", "sale"],
            shortcut: "Alt+N",
            run: (ws) => ws.open({ module: "orders", params: { action: "new" } }),
        },
        {
            id: "orders.open",
            title: "Open orders",
            keywords: ["draft", "confirmed", "picking", "hold"],
            run: (ws) => ws.open({ module: "orders", params: { view: "open" } }),
        },
        {
            id: "orders.late",
            title: "Late shipments",
            keywords: ["delay", "overdue", "shipping"],
            run: (ws) => ws.open({ module: "orders", params: { view: "late" } }),
        },
        {
            id: "orders.pivot",
            title: "Revenue pivot",
            keywords: ["pivot", "month", "region", "sales"],
            run: (ws) => ws.open({ module: "orders", params: { tab: "pivot" } }),
        },
        {
            id: "orders.insights",
            title: "Order insights",
            keywords: ["kpi", "chart", "dashboard"],
            run: (ws) => ws.open({ module: "orders", params: { tab: "insights" } }),
        },
    ],
};
`;export{e as default};