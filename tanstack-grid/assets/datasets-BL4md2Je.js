var e=`// The Atlas datasets the studio opens as sheets. Rows build from the shared entities by index, in
// slices that yield to the page, so a 600,000-row sheet never blocks typing or scrolling.
import {
    dateColumn,
    numberColumn,
    textColumn,
    type ConditionalFormatRule,
    type GridColumnDef,
} from "../../../../../index";
import {
    customer,
    product,
    PRODUCT_COUNT,
    supplier,
    SUPPLIER_COUNT,
    WAREHOUSES,
} from "../../data/entities";
import { isStocked, stockLine } from "../../data/stock";
import type { StudioText } from "./text";

export type SheetRow = Record<string, unknown> & { id: string };

export type DatasetId = "products" | "suppliers" | "warehouses" | "customers" | "stock";

export type FieldKind = "text" | "number" | "money" | "date" | "percent";

export interface FieldSpec {
    readonly field: string;
    readonly kind: FieldKind;
    readonly size?: number;
    /** Read-only fields are keys and derived values. */
    readonly readOnly?: boolean;
}

export interface Dataset {
    readonly id: DatasetId;
    readonly count: number;
    readonly fields: readonly FieldSpec[];
    readonly row: (index: number) => SheetRow;
}

export const CUSTOMER_SAMPLE = 100_000;
const STOCK_PRODUCTS = PRODUCT_COUNT;

const supplierNames = new Map<number, string>();
const supplierName = (id: number): string => {
    let name = supplierNames.get(id);
    if (name === undefined) supplierNames.set(id, (name = supplier(id).name));
    return name;
};

export const DATASETS: Readonly<Record<DatasetId, Dataset>> = {
    products: {
        id: "products",
        count: PRODUCT_COUNT,
        fields: [
            { field: "sku", kind: "text", size: 110, readOnly: true },
            { field: "name", kind: "text", size: 180 },
            { field: "category", kind: "text", size: 110 },
            { field: "subcategory", kind: "text", size: 120 },
            { field: "price", kind: "money" },
            { field: "cost", kind: "money" },
            { field: "weightKg", kind: "number", size: 110 },
            { field: "supplierId", kind: "text", size: 170 },
            { field: "launched", kind: "date", size: 120 },
        ],
        row: (i) => {
            const p = product(i);
            return {
                id: p.sku,
                sku: p.sku,
                name: p.name,
                category: p.category,
                subcategory: p.subcategory,
                price: p.price,
                cost: p.cost,
                weightKg: p.weightKg,
                supplierId: supplierName(p.supplierId),
                launched: p.launched,
            };
        },
    },
    suppliers: {
        id: "suppliers",
        count: SUPPLIER_COUNT,
        fields: [
            { field: "id", kind: "number", size: 80, readOnly: true },
            { field: "name", kind: "text", size: 180 },
            { field: "country", kind: "text", size: 130 },
            { field: "leadTimeDays", kind: "number", size: 150 },
        ],
        row: (i) => {
            const s = supplier(i);
            return {
                id: String(s.id),
                name: s.name,
                country: s.country,
                leadTimeDays: s.leadTimeDays,
            };
        },
    },
    warehouses: {
        id: "warehouses",
        count: WAREHOUSES.length,
        fields: [
            { field: "id", kind: "number", size: 80, readOnly: true },
            { field: "name", kind: "text", size: 140 },
            { field: "country", kind: "text", size: 130 },
            { field: "region", kind: "text", size: 130 },
        ],
        row: (i) => {
            const w = WAREHOUSES[i];
            return { id: String(w.id), name: w.name, country: w.country, region: w.region };
        },
    },
    customers: {
        id: "customers",
        count: CUSTOMER_SAMPLE,
        fields: [
            { field: "code", kind: "text", size: 110, readOnly: true },
            { field: "name", kind: "text", size: 160 },
            { field: "company", kind: "text", size: 170 },
            { field: "segment", kind: "text", size: 140 },
            { field: "country", kind: "text", size: 130 },
            { field: "region", kind: "text", size: 130 },
            { field: "since", kind: "date", size: 140 },
            { field: "creditLimit", kind: "money", size: 130 },
        ],
        row: (i) => {
            const c = customer(i);
            return {
                id: c.code,
                code: c.code,
                name: c.name,
                company: c.company,
                segment: c.segment,
                country: c.country,
                region: c.region,
                since: c.since,
                creditLimit: c.creditLimit,
            };
        },
    },
    stock: {
        id: "stock",
        count: STOCK_PRODUCTS * WAREHOUSES.length,
        fields: [
            { field: "sku", kind: "text", size: 110, readOnly: true },
            { field: "warehouse", kind: "text", size: 130, readOnly: true },
            { field: "onHand", kind: "number", size: 110 },
            { field: "reorderPoint", kind: "number", size: 140 },
        ],
        row: (i) => {
            const productId = Math.floor(i / WAREHOUSES.length);
            const w = i % WAREHOUSES.length;
            const sku = product(productId).sku;
            const line = isStocked(productId, w) ? stockLine(productId, w) : null;
            return {
                id: \`\${sku}@\${w}\`,
                sku,
                warehouse: WAREHOUSES[w].name,
                onHand: line?.onHand ?? 0,
                reorderPoint: line?.reorderPoint ?? 0,
            };
        },
    },
};

/** Lets input and paint run; \`scheduler.yield\` keeps this task's priority where it exists. */
export const yieldToPage = (): Promise<void> => {
    const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (s?.yield) return s.yield();
    return new Promise((resolve) => {
        const ch = new MessageChannel();
        ch.port1.onmessage = () => {
            ch.port1.close();
            resolve();
        };
        ch.port2.postMessage(null);
    });
};

const SLICE_MS = 8;

/** Calls \`step(i)\` for \`0..count\` in time slices; false when \`signal\` aborts. */
export async function eachSliced(
    count: number,
    step: (index: number) => void,
    signal: AbortSignal,
): Promise<boolean> {
    let i = 0;
    while (i < count) {
        const until = performance.now() + SLICE_MS;
        while (i < count && (i & 255 || performance.now() < until)) step(i++);
        if (i < count) await yieldToPage();
        if (signal.aborted) return false;
    }
    return true;
}

/** Builds \`count\` rows in time slices; resolves to null when \`signal\` aborts. */
export async function buildRows(
    count: number,
    row: (index: number) => SheetRow,
    signal: AbortSignal,
    onProgress?: (done: number) => void,
): Promise<SheetRow[] | null> {
    const rows = new Array<SheetRow>(count);
    let i = 0;
    while (i < count) {
        const until = performance.now() + SLICE_MS;
        while (i < count && (i & 255 || performance.now() < until)) rows[i] = row(i++);
        onProgress?.(i);
        if (i < count) await yieldToPage();
        if (signal.aborted) return null;
    }
    return rows;
}

const MONEY: Intl.NumberFormatOptions = { style: "currency", currency: "USD" };
const PERCENT: Intl.NumberFormatOptions = { style: "percent", maximumFractionDigits: 1 };

/** Grid columns for field specs: headers from the dictionary, every field editable but keys. */
export function columnsFor(
    fields: readonly FieldSpec[],
    text: StudioText,
): GridColumnDef<SheetRow>[] {
    return fields.map(({ field, kind, size, readOnly }) => {
        const options = {
            id: field,
            header: text.fields[field] ?? field,
            size: size ?? 120,
            meta: { editable: !readOnly },
        };
        switch (kind) {
            case "number":
                return numberColumn<SheetRow>(field, options);
            case "money":
                return numberColumn<SheetRow>(field, { ...options, format: MONEY });
            case "percent":
                return numberColumn<SheetRow>(field, { ...options, format: PERCENT });
            case "date":
                return dateColumn<SheetRow>(field, options);
            default:
                return textColumn<SheetRow>(field, options);
        }
    });
}

/** Stock sheets mark empty bins and bins under their reorder point. */
export const STOCK_FORMATS: readonly ConditionalFormatRule<SheetRow>[] = [
    {
        columns: ["onHand"],
        when: (value, row) => typeof value === "number" && value < Number(row.reorderPoint),
        className: "studio-low",
    },
    { columns: ["onHand"], when: (value) => value === 0, className: "studio-empty" },
];
`;export{e as default};