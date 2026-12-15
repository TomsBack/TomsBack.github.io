var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Unit {
    code: string;
    /** Base units in one of these: a box of 100 pieces is 100. */
    factor: number;
}

export interface Product {
    sku: string;
    name: string;
    units: readonly Unit[];
    /** Price of one base unit. */
    price: number;
    /** Base units in stock. */
    stock: number;
}

export interface Line {
    id: string;
    product: Product | null;
    qty: number | null;
    unit: string;
    price: number | null;
}

const PIECES: readonly Unit[] = [
    { code: "pc", factor: 1 },
    { code: "box", factor: 100 },
];
const LENGTH: readonly Unit[] = [
    { code: "m", factor: 1 },
    { code: "roll", factor: 50 },
];
const WEIGHT: readonly Unit[] = [
    { code: "kg", factor: 1 },
    { code: "sack", factor: 25 },
];

const FAMILIES: readonly { name: string; units: readonly Unit[]; sizes: readonly string[] }[] = [
    { name: "Hex bolt", units: PIECES, sizes: ["M6 x 30", "M8 x 40", "M10 x 50", "M12 x 60"] },
    { name: "Wood screw", units: PIECES, sizes: ["3.5 x 30", "4 x 40", "5 x 60", "6 x 80"] },
    { name: "Washer", units: PIECES, sizes: ["M6", "M8", "M10", "M12"] },
    { name: "Wall plug", units: PIECES, sizes: ["6 mm", "8 mm", "10 mm"] },
    { name: "Cable tie", units: PIECES, sizes: ["100 mm", "200 mm", "300 mm"] },
    { name: "Hose clamp", units: PIECES, sizes: ["12-22 mm", "20-32 mm", "32-50 mm"] },
    { name: "Copper wire", units: LENGTH, sizes: ["1.5 mm²", "2.5 mm²", "4 mm²"] },
    { name: "Steel chain", units: LENGTH, sizes: ["4 mm", "6 mm", "8 mm"] },
    { name: "Garden hose", units: LENGTH, sizes: ['1/2"', '3/4"'] },
    { name: "Tile adhesive", units: WEIGHT, sizes: ["C1", "C2"] },
    { name: "Plaster", units: WEIGHT, sizes: ["fine", "coarse"] },
];
const FINISHES = ["zinc", "steel", "brass", "black", "stainless"] as const;

/** A seeded catalog: the same products, prices and stock on every load. */
export const makeCatalog = (count: number): Product[] => {
    const random = seededRandom(17);
    const products: Product[] = [];
    for (let i = 0; i < count; i++) {
        const family = FAMILIES[i % FAMILIES.length];
        const size = pick(random, family.sizes);
        const finish = family.units === PIECES ? \` \${pick(random, FINISHES)}\` : "";
        const base = family.units === PIECES ? 0.04 + random() * 0.6 : 0.8 + random() * 6;
        products.push({
            sku: \`\${family.name.slice(0, 2).toUpperCase()}-\${String(1000 + i)}\`,
            name: \`\${family.name} \${size}\${finish}\`,
            units: family.units,
            price: Math.round(base * 100) / 100,
            stock: Math.floor(random() * 4000),
        });
    }
    return products;
};

export const unitOf = (product: Product | null, code: string): Unit | undefined =>
    product?.units.find((u) => u.code === code);

export const unitPrice = (product: Product, code: string): number =>
    Math.round(product.price * (unitOf(product, code)?.factor ?? 1) * 100) / 100;

const wait = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const id = setTimeout(resolve, ms);
        signal?.addEventListener("abort", () => {
            clearTimeout(id);
            reject(signal.reason);
        });
    });

/** The catalog server: products whose SKU or name contains every word of \`query\`. */
export const searchProducts = async (
    catalog: readonly Product[],
    query: string,
    signal?: AbortSignal,
): Promise<Product[]> => {
    await wait(SEARCH_MS, signal);
    const words = query.toLowerCase().split(/\\s+/).filter(Boolean);
    const found: Product[] = [];
    for (const p of catalog) {
        const text = \`\${p.sku} \${p.name}\`.toLowerCase();
        if (words.every((w) => text.includes(w))) found.push(p);
        if (found.length === 20) break;
    }
    return found;
};

export const SEARCH_MS = 250;
export const STOCK_MS = 300;

/** The warehouse server: a message when \`qty\` of \`unit\` is more than the stock. */
export const checkStock = async (
    product: Product,
    unit: string,
    qty: number,
): Promise<string | null> => {
    await wait(STOCK_MS);
    const factor = unitOf(product, unit)?.factor ?? 1;
    if (qty * factor <= product.stock) return null;
    const most = Math.floor(product.stock / factor);
    return \`Need \${most} \${unit} or fewer: \${product.stock} \${product.units[0].code} in stock\`;
};

export const newLine = (n: number): Line => ({
    id: \`line-\${n}\`,
    product: null,
    qty: null,
    unit: "",
    price: null,
});

/** Seeded order lines, then the empty line new entries go into. */
export const makeLines = (catalog: readonly Product[], count: number): Line[] => {
    const random = seededRandom(5);
    const lines: Line[] = [];
    for (let i = 0; i < count; i++) {
        const product = catalog[Math.floor(random() * catalog.length)];
        const unit = product.units[0].code;
        lines.push({
            id: \`line-\${i + 1}\`,
            product,
            qty: 1 + Math.floor(random() * 20),
            unit,
            price: unitPrice(product, unit),
        });
    }
    lines.push(newLine(count + 1));
    return lines;
};
`;export{e as default};