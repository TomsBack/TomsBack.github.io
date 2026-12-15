var e=`// Links opened in the workspace, newest first, for the palette and the home module's list. The
// contract has no recent list, so the shell keeps it in localStorage and announces changes.
import type { AtlasLink } from "../contract";
import { customer, product, supplier, WAREHOUSES } from "../data/entities";
import { localized } from "./language";

export interface RecentLink {
    readonly link: AtlasLink;
    readonly at: number;
}

const KEY = "meridian-atlas-recent";
const MAX = 12;
const CHANGED = "atlas-recent-changed";

const sameLink = (a: AtlasLink, b: AtlasLink) =>
    a.module === b.module && JSON.stringify(a.params ?? {}) === JSON.stringify(b.params ?? {});

export const readRecent = (): RecentLink[] => {
    try {
        const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "[]") as unknown;
        return Array.isArray(raw) ? (raw as RecentLink[]).filter((r) => r?.link?.module) : [];
    } catch {
        return [];
    }
};

export const rememberLink = (link: AtlasLink): void => {
    const list = [{ link, at: Date.now() }, ...readRecent().filter((r) => !sameLink(r.link, link))];
    try {
        globalThis.localStorage?.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    } catch {
        // A full quota: the list is not kept.
    }
    globalThis.dispatchEvent?.(new Event(CHANGED));
};

export const clearRecent = (): void => {
    globalThis.localStorage?.removeItem(KEY);
    globalThis.dispatchEvent?.(new Event(CHANGED));
};

export const subscribeRecent = (listener: () => void): (() => void) => {
    globalThis.addEventListener(CHANGED, listener);
    globalThis.addEventListener("storage", listener);
    return () => {
        globalThis.removeEventListener(CHANGED, listener);
        globalThis.removeEventListener("storage", listener);
    };
};

/** What a link points at, in words: "Ada Novak (C0000042)". Null for a module's start. */
export const linkSubject = (link: AtlasLink): string | null => {
    const p = link.params ?? {};
    if (typeof p.customerId === "number") {
        const c = customer(p.customerId);
        return \`\${c.name} (\${c.code})\`;
    }
    if (typeof p.productId === "number") {
        const item = product(p.productId);
        return \`\${item.name} (\${item.sku})\`;
    }
    if (typeof p.supplierId === "number") return supplier(p.supplierId).name;
    if (typeof p.warehouseId === "number") {
        return WAREHOUSES[p.warehouseId]?.name ?? String(p.warehouseId);
    }
    if (typeof p.orderId === "string" || typeof p.orderId === "number") {
        return localized(\`Order \${p.orderId}\`, \`Objednávka \${p.orderId}\`);
    }
    if (typeof p.shipmentId === "string" || typeof p.shipmentId === "number") {
        return localized(\`Shipment \${p.shipmentId}\`, \`Zásilka \${p.shipmentId}\`);
    }
    // Other params (a view, a filter) are the module's own business.
    return null;
};
`;export{e as default};