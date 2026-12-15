var e=`import {
    createServerDataSource,
    serverListMatch,
    type ServerDataSource,
    type ServerFilter,
    type ServerQuery,
} from "../../../index";
import { CATEGORIES, type Product } from "./catalogData";

const wait = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, ms);
        signal.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(signal.reason);
        });
    });

const fieldOf = (p: Product, field: string): unknown =>
    (p as unknown as Record<string, unknown>)[field];

const matches = (p: Product, f: ServerFilter): boolean => {
    switch (f.op) {
        case "and":
            return f.filters.every((g) => matches(p, g));
        case "or":
            return f.filters.some((g) => matches(p, g));
        case "in":
        case "notIn": {
            const v = fieldOf(p, f.field);
            const hit = f.values.includes(v === null || v === undefined ? null : String(v));
            return f.op === "in" ? hit : !hit;
        }
        case "contains":
        case "notContains":
        case "startsWith":
        case "endsWith": {
            const v = String(fieldOf(p, f.field) ?? "").toLowerCase();
            const q = f.value.toLowerCase();
            if (f.op === "contains") return v.includes(q);
            if (f.op === "notContains") return !v.includes(q);
            return f.op === "startsWith" ? v.startsWith(q) : v.endsWith(q);
        }
        case "between": {
            const v = Number(fieldOf(p, f.field));
            return v >= Number(f.from) && v <= Number(f.to);
        }
        case "custom":
            return true;
        case "hasAny":
        case "hasAll":
        case "hasNone":
        case "isEmpty":
            return serverListMatch(f, fieldOf(p, f.field));
        default: {
            const v = Number(fieldOf(p, f.field));
            const w = Number(f.value);
            if (f.op === "eq") return v === w;
            if (f.op === "neq") return v !== w;
            if (f.op === "lt") return v < w;
            if (f.op === "lte") return v <= w;
            if (f.op === "gt") return v > w;
            return v >= w;
        }
    }
};

/**
 * A catalog backend in the page: filters, searches and sorts the products, then answers a slice
 * without a total, as a search API that never counts. The grid finds the end from a short answer.
 */
export function createCatalogSource(products: readonly Product[]): {
    source: ServerDataSource<Product>;
    /** Every answer from now on takes \`ms\`. */
    setLatency: (ms: number) => void;
} {
    let latency = 400;
    // The last few queries' matching rows in order, as a backend's result cache would hold them.
    const cache = new Map<string, readonly Product[]>();
    const run = (query: ServerQuery): readonly Product[] => {
        const key = JSON.stringify(query);
        const hit = cache.get(key);
        if (hit) return hit;
        const q = query.quickFilter?.trim().toLowerCase();
        const filter = query.filter;
        let rows = products.filter(
            (p) =>
                (!filter || matches(p, filter)) &&
                (!q ||
                    p.name.toLowerCase().includes(q) ||
                    p.brand.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q)),
        );
        if (query.sort.length) {
            rows = rows.slice().sort((a, b) => {
                for (const { field, direction } of query.sort) {
                    const x = fieldOf(a, field) as number | string;
                    const y = fieldOf(b, field) as number | string;
                    const c = x < y ? -1 : x > y ? 1 : 0;
                    if (c) return direction === "asc" ? c : -c;
                }
                return a.id - b.id;
            });
        }
        if (cache.size >= 8) cache.delete(cache.keys().next().value!);
        cache.set(key, rows);
        return rows;
    };
    const source = createServerDataSource<Product>({
        getRowId: (p) => String(p.id),
        blockSize: 100,
        getRows: async ({ start, end, query }, { signal }) => {
            await wait(latency, signal);
            return { rows: run(query).slice(start, end), rowCount: -1 };
        },
        getFacets: async (columnId) => (columnId === "category" ? [...CATEGORIES] : []),
    });
    return { source, setLatency: (ms) => (latency = ms) };
}
`;export{e as default};