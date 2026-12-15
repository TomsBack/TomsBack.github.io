var e=`// Stock per product and warehouse, from each pair's index: demand, lead time and the reorder rule.
import { hash01, product, PRODUCT_COUNT, supplier, WAREHOUSES } from "./entities";

const SEED = 67;
/** Days of demand an order covers on top of the reorder point. */
export const ORDER_COVER_DAYS = 14;
const SHORT_SHARE = 0.08;
export const PACK_SIZES = [6, 12, 24, 48] as const;

export type Urgency = "critical" | "low" | "ok";

export interface StockLine {
    readonly id: string;
    readonly productId: number;
    readonly sku: string;
    readonly name: string;
    readonly category: string;
    readonly warehouseId: number;
    readonly warehouse: string;
    readonly supplierId: number;
    readonly supplier: string;
    readonly leadDays: number;
    readonly packSize: number;
    readonly unitCost: number;
    readonly dailyDemand: number;
    readonly onHand: number;
    readonly onOrder: number;
    readonly reorderPoint: number;
    /** Units to order now, a whole number of packs; 0 when stock covers the reorder point. */
    readonly suggested: number;
    readonly coverDays: number;
    readonly urgency: Urgency;
    readonly trend: readonly number[];
}

export const stockLineId = (productId: number, warehouseId: number): string =>
    \`\${productId}-\${warehouseId}\`;

/** About a third of the products are kept in each warehouse. */
export const isStocked = (productId: number, warehouseId: number): boolean =>
    hash01(SEED, productId * 16 + warehouseId, 1) < 0.34;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The product of a SKU such as \`HO-00042\`. */
export const skuProduct = (sku: string): number | null => {
    const id = Number(sku.slice(3));
    return Number.isInteger(id) && id >= 0 && id < PRODUCT_COUNT ? id : null;
};

/** Recomputes the rule after \`onHand\` or \`onOrder\` changed. */
export function withStock(line: StockLine, onHand: number, onOrder: number): StockLine {
    const { dailyDemand, reorderPoint, packSize, leadDays } = line;
    const short = reorderPoint + dailyDemand * ORDER_COVER_DAYS - onHand - onOrder;
    const suggested = onHand + onOrder < reorderPoint ? Math.ceil(short / packSize) * packSize : 0;
    const coverDays = dailyDemand > 0 ? round1(onHand / dailyDemand) : 999;
    return {
        ...line,
        onHand,
        onOrder,
        suggested,
        coverDays,
        urgency: suggested === 0 ? "ok" : coverDays < leadDays ? "critical" : "low",
    };
}

export function stockLine(productId: number, warehouseId: number): StockLine {
    const k = productId * 16 + warehouseId;
    const h = (salt: number) => hash01(SEED, k, salt);
    const p = product(productId);
    const s = supplier(p.supplierId);
    const dailyDemand = round1(0.2 + h(2) ** 2 * 18);
    const leadDays = s.leadTimeDays;
    const safety = Math.ceil(dailyDemand * Math.sqrt(leadDays) * 1.5);
    const reorderPoint = Math.ceil(dailyDemand * leadDays + safety);
    const packSize = PACK_SIZES[Math.floor(h(3) * PACK_SIZES.length)];
    // About one pair in twelve has dropped under its reorder point.
    const fill = h(4);
    const onHand = Math.floor(
        reorderPoint * (fill < SHORT_SHARE ? fill / SHORT_SHARE : 1 + (fill - SHORT_SHARE) * 1.5),
    );
    const onOrder = h(5) < 0.2 ? packSize * (1 + Math.floor(h(6) * 4)) : 0;
    // Last 8 weeks of units sold, around the daily demand.
    const trend = Array.from({ length: 8 }, (_, i) =>
        Math.round(dailyDemand * 7 * (0.6 + hash01(SEED, k * 8 + i, 7) * 0.8)),
    );
    return withStock(
        {
            id: stockLineId(productId, warehouseId),
            productId,
            sku: p.sku,
            name: p.name,
            category: p.category,
            warehouseId,
            warehouse: WAREHOUSES[warehouseId].name,
            supplierId: p.supplierId,
            supplier: s.name,
            leadDays,
            packSize,
            unitCost: p.cost,
            dailyDemand,
            onHand: 0,
            onOrder: 0,
            reorderPoint,
            suggested: 0,
            coverDays: 0,
            urgency: "ok",
            trend,
        },
        onHand,
        onOrder,
    );
}

/** Units on hand of a product in a warehouse at the seed; 0 where the warehouse does not keep it. */
export const onHandOf = (productId: number, warehouseId: number): number =>
    isStocked(productId, warehouseId) ? stockLine(productId, warehouseId).onHand : 0;

/** Pairs below their reorder point among products \`[from, to)\`, as two parallel arrays. */
export function findShortages(
    from = 0,
    to = PRODUCT_COUNT,
): { products: Int32Array; warehouses: Uint8Array } {
    const products: number[] = [];
    const warehouses: number[] = [];
    for (let p = from; p < to; p++) {
        for (let w = 0; w < WAREHOUSES.length; w++) {
            if (!isStocked(p, w)) continue;
            // Cheap test first: only pairs under their reorder point build a line.
            if (hash01(SEED, p * 16 + w, 4) >= SHORT_SHARE) continue;
            if (stockLine(p, w).suggested > 0) {
                products.push(p);
                warehouses.push(w);
            }
        }
    }
    return { products: Int32Array.from(products), warehouses: Uint8Array.from(warehouses) };
}
`;export{e as default};