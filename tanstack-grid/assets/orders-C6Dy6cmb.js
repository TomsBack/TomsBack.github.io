var e=`import {
    hash01,
    product,
    PRODUCT_COUNT,
    supplier,
    SUPPLIER_COUNT,
    WAREHOUSES,
} from "../../data/entities";
import type { StockLine } from "../../data/stock";

export type PoStatus = "draft" | "submitted" | "approved" | "rejected" | "sent";
export type Priority = "normal" | "rush";
export type Role = "buyer" | "manager" | "director" | "viewer";

export const ROLES: readonly Role[] = ["buyer", "manager", "director", "viewer"];
/** The buyer the demo signs in as; other buyers' drafts are theirs to change. */
export const ME = "Eva Horak";
const BUYERS = [ME, ME, "Tomas Brandt", "Lena Moreau"] as const;
/** Largest order total each role may approve. */
export const APPROVAL_LIMIT: Record<Role, number> = {
    buyer: 0,
    manager: 25_000,
    director: Number.POSITIVE_INFINITY,
    viewer: 0,
};

export interface PoLine {
    readonly id: string;
    readonly productId: number;
    readonly sku: string;
    readonly name: string;
    readonly qty: number;
    readonly unitCost: number;
}

export interface PurchaseOrder {
    readonly id: string;
    readonly supplierId: number;
    readonly supplier: string;
    readonly warehouseId: number;
    readonly warehouse: string;
    readonly buyer: string;
    readonly created: Date;
    readonly needBy: Date;
    readonly priority: Priority;
    readonly status: PoStatus;
    readonly note: string;
    readonly lines: readonly PoLine[];
    readonly total: number;
}

const DAY_MS = 86_400_000;
const SEED = 71;
const SEEDED = 240;
const FIRST_NUMBER = 24_001;
const STATUS_MIX: readonly PoStatus[] = [
    "draft",
    "draft",
    "submitted",
    "submitted",
    "approved",
    "sent",
    "sent",
    "rejected",
];

export const totalOf = (lines: readonly PoLine[]): number =>
    Math.round(lines.reduce((sum, l) => sum + l.qty * l.unitCost, 0) * 100) / 100;

const poId = (n: number) => \`PO-\${n}\`;

/** Why the role cannot change this order, or null when it can. */
export type LockKind = "viewOnly" | "waiting" | "approved" | "sent" | "otherBuyer";

export function lockOf(po: PurchaseOrder, role: Role): LockKind | null {
    if (role === "viewer") return "viewOnly";
    if (po.status === "sent") return "sent";
    if (po.status === "approved") return "approved";
    if (po.status === "submitted") return role === "buyer" ? "waiting" : null;
    if (role === "buyer" && po.buyer !== ME) return "otherBuyer";
    return null;
}

export const canSubmit = (po: PurchaseOrder, role: Role): boolean =>
    (po.status === "draft" || po.status === "rejected") && lockOf(po, role) === null;
export const canApprove = (po: PurchaseOrder, role: Role): boolean =>
    po.status === "submitted" && po.total <= APPROVAL_LIMIT[role];
export const canSend = (po: PurchaseOrder, role: Role): boolean =>
    po.status === "approved" && role !== "viewer";

function seededOrder(i: number, today: number): PurchaseOrder {
    const h = (salt: number) => hash01(SEED, i, salt);
    const supplierId = Math.floor(h(1) * SUPPLIER_COUNT);
    const warehouseId = Math.floor(h(2) * WAREHOUSES.length);
    const s = supplier(supplierId);
    const count = 1 + Math.floor(h(3) * 6);
    const lines: PoLine[] = [];
    for (let k = 0; k < count; k++) {
        const p = product(Math.floor(hash01(SEED, i * 8 + k, 4) * PRODUCT_COUNT));
        lines.push({
            id: \`\${poId(FIRST_NUMBER + i)}-\${k + 1}\`,
            productId: p.id,
            sku: p.sku,
            name: p.name,
            qty: 6 * (1 + Math.floor(hash01(SEED, i * 8 + k, 5) * 10)),
            unitCost: p.cost,
        });
    }
    const created = today - Math.floor(h(6) * 40) * DAY_MS;
    return {
        id: poId(FIRST_NUMBER + i),
        supplierId,
        supplier: s.name,
        warehouseId,
        warehouse: WAREHOUSES[warehouseId].name,
        buyer: BUYERS[Math.floor(h(7) * BUYERS.length)],
        created: new Date(created),
        needBy: new Date(created + (s.leadTimeDays + 3) * DAY_MS),
        priority: h(8) < 0.15 ? "rush" : "normal",
        status: STATUS_MIX[Math.floor(h(9) * STATUS_MIX.length)],
        note: "",
        lines,
        total: totalOf(lines),
    };
}

/** The order book: seeded orders plus the ones created from reorder suggestions. */
export class OrderBook {
    private orders: readonly PurchaseOrder[];
    private next = FIRST_NUMBER + SEEDED;
    private readonly listeners = new Set<() => void>();

    constructor(today: number) {
        this.orders = Array.from({ length: SEEDED }, (_, i) => seededOrder(SEEDED - 1 - i, today));
    }

    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    readonly getOrders = (): readonly PurchaseOrder[] => this.orders;

    set(next: readonly PurchaseOrder[]): void {
        this.orders = next;
        for (const listener of this.listeners) listener();
    }

    update(ids: ReadonlySet<string>, change: (po: PurchaseOrder) => PurchaseOrder): void {
        this.set(this.orders.map((po) => (ids.has(po.id) ? change(po) : po)));
    }

    /** One draft per supplier and warehouse, newest first. */
    createFrom(lines: readonly StockLine[], today: number): PurchaseOrder[] {
        const groups = new Map<string, StockLine[]>();
        for (const line of lines) {
            const key = \`\${line.supplierId}-\${line.warehouseId}\`;
            const group = groups.get(key);
            if (group) group.push(line);
            else groups.set(key, [line]);
        }
        const created: PurchaseOrder[] = [];
        for (const group of groups.values()) {
            const first = group[0];
            const id = poId(this.next++);
            const poLines = group.map((l, k) => ({
                id: \`\${id}-\${k + 1}\`,
                productId: l.productId,
                sku: l.sku,
                name: l.name,
                qty: l.suggested,
                unitCost: l.unitCost,
            }));
            created.push({
                id,
                supplierId: first.supplierId,
                supplier: first.supplier,
                warehouseId: first.warehouseId,
                warehouse: first.warehouse,
                buyer: ME,
                created: new Date(today),
                needBy: new Date(today + first.leadDays * DAY_MS),
                priority: group.some((l) => l.urgency === "critical") ? "rush" : "normal",
                status: "draft",
                note: "",
                lines: poLines,
                total: totalOf(poLines),
            });
        }
        this.set([...created, ...this.orders]);
        return created;
    }
}
`;export{e as default};