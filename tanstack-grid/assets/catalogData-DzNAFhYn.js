var e=`// Catalog rows: the shared products with status, rating, 12 months of sales and stock in each
// warehouse, all from hashes of the product id, so any module gets the same numbers.
import { hash01, product, PRODUCT_COUNT, supplier, WAREHOUSES } from "../../data/entities";
import { isStocked, onHandOf, stockLine } from "../../data/stock";

export const STATUSES = ["active", "seasonal", "discontinued"] as const;
export type ProductStatus = (typeof STATUSES)[number];

/** Units below which a warehouse reorders the product; 0 where it does not keep it. */
export const reorderPointAt = (productId: number, warehouseId: number): number =>
    isStocked(productId, warehouseId) ? stockLine(productId, warehouseId).reorderPoint : 0;

/** Total stock under this is low. */
export const LOW_STOCK = 400;

export interface CatalogRow {
    readonly id: string;
    readonly productId: number;
    readonly sku: string;
    readonly name: string;
    readonly category: string;
    readonly subcategory: string;
    readonly status: ProductStatus;
    readonly price: number;
    readonly cost: number;
    readonly weightKg: number;
    readonly supplierId: number;
    readonly supplierName: string;
    readonly leadTimeDays: number;
    readonly launched: Date;
    readonly rating: number;
    /** Units sold per month, oldest first. */
    readonly sales: readonly number[];
    /** Units per warehouse, by warehouse id. */
    readonly stock: readonly number[];
    readonly stockTotal: number;
    /** Featured products show a large picture. */
    readonly featured: boolean;
}

const suppliers = new Map<number, { name: string; leadTimeDays: number }>();
const supplierOf = (id: number) => {
    let s = suppliers.get(id);
    if (!s) suppliers.set(id, (s = supplier(id)));
    return s;
};

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

export function catalogRow(productId: number): CatalogRow {
    const p = product(productId);
    const s = supplierOf(p.supplierId);
    const r = hash01(71, productId);
    const status: ProductStatus = r < 0.08 ? "discontinued" : r < 0.22 ? "seasonal" : "active";
    const base = 20 + hash01(72, productId) * 380;
    const season = status === "seasonal" ? 0.9 : 0.25;
    const sales = Array.from({ length: 12 }, (_, m) =>
        Math.round(
            base *
                (1 + season * Math.sin(((m + (productId % 12)) / 12) * Math.PI * 2)) *
                (0.75 + hash01(73, productId, m) * 0.5),
        ),
    );
    const stock = WAREHOUSES.map((w) =>
        status === "discontinued" ? 0 : onHandOf(productId, w.id),
    );
    return {
        id: String(productId),
        productId,
        sku: p.sku,
        name: p.name,
        category: p.category,
        subcategory: p.subcategory,
        status,
        price: p.price,
        cost: p.cost,
        weightKg: p.weightKg,
        supplierId: p.supplierId,
        supplierName: s.name,
        leadTimeDays: s.leadTimeDays,
        launched: p.launched,
        rating: Math.round((2.5 + hash01(74, productId) * 2.5) * 10) / 10,
        sales,
        stock,
        stockTotal: sum(stock),
        featured: hash01(75, productId) < 0.06,
    };
}

/** The same row with one warehouse's units changed. */
export const withWarehouseUnits = (
    row: CatalogRow,
    warehouseId: number,
    units: number,
): CatalogRow => {
    const stock = row.stock.slice();
    stock[warehouseId] = units;
    return { ...row, stock, stockTotal: sum(stock) };
};

const yieldToPage = (): Promise<void> => {
    const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (s?.yield) return s.yield();
    return new Promise((resolve) => setTimeout(resolve, 0));
};

const SLICE_MS = 8;

/** Every catalog row, built in slices that yield to the page; null when \`signal\` aborts. */
export async function loadCatalog(
    signal: AbortSignal,
    onProgress: (done: number) => void,
    count = PRODUCT_COUNT,
): Promise<CatalogRow[] | null> {
    const rows = new Array<CatalogRow>(count);
    let i = 0;
    while (i < count) {
        const until = performance.now() + SLICE_MS;
        while (i < count && (i & 127 || performance.now() < until)) rows[i] = catalogRow(i++);
        onProgress(i);
        if (i < count) await yieldToPage();
        if (signal.aborted) return null;
    }
    return rows;
}

/** Products whose SKU or name holds \`query\`, the first \`limit\`, in slices; aborts with \`signal\`. */
export async function searchProducts(
    query: string,
    signal: AbortSignal,
    limit = 12,
): Promise<{ id: number; sku: string; name: string; category: string }[]> {
    const q = query.trim().toLowerCase();
    const hits: { id: number; sku: string; name: string; category: string }[] = [];
    if (!q) return hits;
    let i = 0;
    while (i < PRODUCT_COUNT && hits.length < limit) {
        const until = performance.now() + SLICE_MS;
        while (i < PRODUCT_COUNT && hits.length < limit && (i & 255 || performance.now() < until)) {
            const p = product(i++);
            if (p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
                hits.push({ id: p.id, sku: p.sku, name: p.name, category: p.category });
        }
        if (i < PRODUCT_COUNT && hits.length < limit) {
            await yieldToPage();
            if (signal.aborted) return [];
        }
    }
    return hits;
}
`;export{e as default};