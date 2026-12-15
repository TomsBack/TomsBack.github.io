var e=`import LocalShippingOutlined from "@mui/icons-material/LocalShippingOutlined";

import type { AtlasModule, AtlasSearchHit } from "../../contract";
import { WAREHOUSES } from "../../data/entities";
import { shipmentId, shipmentIndex } from "./shipments";

const MAX_HITS = 8;

const search = async (query: string, signal: AbortSignal): Promise<AtlasSearchHit[]> => {
    const q = query.trim().toLowerCase();
    if (q.length < 2 || signal.aborted) return [];
    const hits: AtlasSearchHit[] = [];
    const index = shipmentIndex(q);
    if (index !== null) {
        const id = shipmentId(index);
        hits.push({
            title: id,
            subtitle: "Shipment",
            link: { module: "operations", params: { shipmentId: id } },
        });
    }
    for (const w of WAREHOUSES) {
        if (hits.length >= MAX_HITS) break;
        if (!w.name.toLowerCase().includes(q) && !w.country.toLowerCase().includes(q)) continue;
        hits.push({
            title: \`\${w.name} capacity\`,
            subtitle: \`Warehouse, \${w.country}\`,
            link: { module: "operations", params: { tab: "capacity", warehouseId: w.id } },
        });
        hits.push({
            title: \`\${w.name} shipments\`,
            subtitle: "Live shipments",
            link: { module: "operations", params: { warehouseId: w.id } },
        });
    }
    if ("delayed".startsWith(q) || "late".startsWith(q))
        hits.push({
            title: "Delayed shipments",
            subtitle: "Live shipments",
            link: { module: "operations", params: { status: "delayed" } },
        });
    return hits.slice(0, MAX_HITS);
};

export const module: AtlasModule = {
    id: "operations",
    title: "Operations",
    description: "Live shipments, warehouse capacity, a shipment timeline and alerts",
    icon: LocalShippingOutlined,
    order: 40,
    load: () => import("./index"),
    urlKeys: ["tab"],
    search,
    commands: [
        {
            id: "operations.live",
            title: "Live shipments",
            keywords: ["shipments", "tracking", "stream"],
            run: (ws) => ws.open({ module: "operations", params: { tab: "live" } }),
        },
        {
            id: "operations.delayed",
            title: "Delayed shipments",
            keywords: ["late", "delay"],
            run: (ws) => ws.open({ module: "operations", params: { status: "delayed" } }),
        },
        {
            id: "operations.capacity",
            title: "Warehouse capacity",
            keywords: ["heatmap", "utilization", "weeks"],
            run: (ws) => ws.open({ module: "operations", params: { tab: "capacity" } }),
        },
        {
            id: "operations.timeline",
            title: "Shipment timeline",
            keywords: ["gantt", "schedule", "plan"],
            run: (ws) => ws.open({ module: "operations", params: { tab: "timeline" } }),
        },
        {
            id: "operations.alerts",
            title: "Operations alerts",
            keywords: ["temperature", "cold chain", "warnings"],
            run: (ws) => ws.open({ module: "operations", params: { tab: "alerts" } }),
        },
    ],
};
`;export{e as default};