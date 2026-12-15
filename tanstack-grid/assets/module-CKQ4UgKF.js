var e=`import ShoppingCartOutlined from "@mui/icons-material/ShoppingCartOutlined";

import type { AtlasModule, AtlasSearchHit } from "../../contract";
import { product, PRODUCT_COUNT, supplier } from "../../data/entities";
import { SCORED_SUPPLIERS, scoredSupplierId } from "./deliveries";

const MAX_HITS = 8;
const PO = /^po-?(\\d{5})$/;
const SKU = /^([a-z]{2})-?(\\d{1,5})$/;

const search = async (query: string, signal: AbortSignal): Promise<AtlasSearchHit[]> => {
    const q = query.trim().toLowerCase();
    if (q.length < 2 || signal.aborted) return [];
    const hits: AtlasSearchHit[] = [];
    const po = PO.exec(q);
    if (po)
        hits.push({
            title: \`PO-\${po[1]}\`,
            subtitle: "Purchase order",
            link: { module: "purchasing", params: { orderId: \`PO-\${po[1]}\` } },
        });
    const sku = SKU.exec(q);
    const id = sku ? Number(sku[2]) : NaN;
    if (sku && id < PRODUCT_COUNT && product(id).sku.toLowerCase().startsWith(sku[1]))
        hits.push({
            title: \`\${product(id).sku} stock\`,
            subtitle: product(id).name,
            link: { module: "purchasing", params: { productId: id } },
        });
    for (let i = 0; i < SCORED_SUPPLIERS && hits.length < MAX_HITS; i++) {
        const s = supplier(scoredSupplierId(i));
        if (!s.name.toLowerCase().includes(q)) continue;
        hits.push({
            title: s.name,
            subtitle: "Supplier scorecard",
            link: { module: "purchasing", params: { tab: "suppliers" } },
        });
    }
    return hits;
};

export const module: AtlasModule = {
    id: "purchasing",
    title: "Purchasing",
    description: "Reorder suggestions, purchase orders and approvals, supplier scores, receiving",
    icon: ShoppingCartOutlined,
    order: 50,
    load: () => import("./index"),
    urlKeys: ["tab"],
    search,
    commands: [
        {
            id: "purchasing.reorder",
            title: "Reorder suggestions",
            keywords: ["stock", "replenish", "shortage"],
            run: (ws) => ws.open({ module: "purchasing", params: { tab: "reorder" } }),
        },
        {
            id: "purchasing.orders",
            title: "Purchase orders",
            keywords: ["po", "approve", "approval"],
            run: (ws) => ws.open({ module: "purchasing", params: { tab: "orders" } }),
        },
        {
            id: "purchasing.suppliers",
            title: "Supplier scorecard",
            keywords: ["on time", "lead time", "spend", "pivot"],
            run: (ws) => ws.open({ module: "purchasing", params: { tab: "suppliers" } }),
        },
        {
            id: "purchasing.receiving",
            title: "Receiving plan",
            keywords: ["dock", "pallets", "inbound", "week"],
            run: (ws) => ws.open({ module: "purchasing", params: { tab: "receiving" } }),
        },
    ],
};
`;export{e as default};