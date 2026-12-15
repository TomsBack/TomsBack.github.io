var e=`import { pick, seededRandom } from "../../data/d3-random";

export const STATUSES = ["Active", "Draft", "Archived"] as const;
export type Status = (typeof STATUSES)[number];

export const CATEGORIES = [
    "Kitchen",
    "Outdoor",
    "Office",
    "Lighting",
    "Bath",
    "Garden",
    "Storage",
    "Textiles",
    "Tools",
    "Toys",
    "Sports",
    "Pets",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Stock at or under this is low; 0 is out of stock. */
export const LOW_STOCK = 10;
export const DAY = 86_400_000;

/** A product, or one of its variants (\`parentId\` set, no variants of its own). */
export interface Product {
    id: string;
    sku: string;
    name: string;
    category: Category;
    status: Status;
    price: number;
    stock: number;
    updated: Date;
    /** Index into \`SWATCHES\`. */
    color: number;
    parentId?: string;
    variants?: Product[];
}

export interface HistoryEntry {
    at: Date;
    what: string;
    who: string;
}

export const SWATCHES = [
    "#e57373",
    "#64b5f6",
    "#81c784",
    "#ffb74d",
    "#ba68c8",
    "#4db6ac",
    "#a1887f",
    "#90a4ae",
];
const COLOR_NAMES = ["Red", "Blue", "Green", "Amber", "Violet", "Teal", "Walnut", "Slate"];
const SIZES = ["S", "M", "L", "XL"];

const ADJECTIVES = [
    "Classic",
    "Compact",
    "Nordic",
    "Rustic",
    "Urban",
    "Coastal",
    "Studio",
    "Alpine",
    "Modern",
    "Vintage",
    "Everyday",
    "Pro",
];
const NOUNS: Record<Category, readonly string[]> = {
    Kitchen: ["Kettle", "Knife set", "Pan", "Cutting board", "Mixing bowl", "Teapot"],
    Outdoor: ["Lantern", "Camp chair", "Cooler", "Hammock", "Tent", "Fire pit"],
    Office: ["Desk lamp", "Notebook", "Desk organizer", "Monitor stand", "Pen case", "Chair mat"],
    Lighting: ["Pendant light", "Floor lamp", "LED strip", "Wall sconce", "Table lamp", "Bulb"],
    Bath: ["Towel", "Bath mat", "Soap dish", "Shower caddy", "Robe", "Mirror"],
    Garden: ["Planter", "Hose", "Pruner", "Watering can", "Seed tray", "Trowel"],
    Storage: ["Shelf", "Basket", "Storage box", "Hook rack", "Drawer unit", "Bin"],
    Textiles: ["Throw", "Cushion", "Curtain", "Rug", "Duvet cover", "Tablecloth"],
    Tools: ["Drill", "Hammer", "Tape measure", "Level", "Screwdriver set", "Saw"],
    Toys: ["Puzzle", "Building set", "Plush bear", "Kite", "Board game", "Train set"],
    Sports: ["Yoga mat", "Water bottle", "Jump rope", "Dumbbell", "Racket", "Ball"],
    Pets: ["Pet bed", "Leash", "Bowl", "Scratcher", "Carrier", "Toy mouse"],
};
const PEOPLE = ["Ana Novak", "Ben Silva", "Chloe Berg", "David Lind", "Eva Meyer", "Hugo Ricci"];

const roundPrice = (n: number) => Math.round(n) - 0.01;

/** \`count\` products, about 40% with 2 to 4 variants; the same list for the same count. */
export const makeCatalog = (count: number, now: number): Product[] => {
    const random = seededRandom(42);
    const out: Product[] = new Array(count);
    for (let i = 0; i < count; i++) {
        const category = CATEGORIES[Math.floor(random() * CATEGORIES.length)];
        const name = \`\${pick(random, ADJECTIVES)} \${pick(random, NOUNS[category]).toLowerCase()}\`;
        const id = \`P\${String(i + 1).padStart(5, "0")}\`;
        const r = random();
        const status: Status = r < 0.78 ? "Active" : r < 0.93 ? "Draft" : "Archived";
        const base = roundPrice(5 + random() ** 2 * 400);
        const updated = new Date(now - Math.floor(random() ** 3 * 365 * DAY));
        const color = Math.floor(random() * SWATCHES.length);
        const product: Product = {
            id,
            sku: \`\${category.slice(0, 3).toUpperCase()}-\${String(1000 + i)}\`,
            name: name.charAt(0).toUpperCase() + name.slice(1),
            category,
            status,
            price: base,
            stock: stockOf(random),
            updated,
            color,
        };
        if (random() < 0.4) {
            const sized = random() < 0.5;
            const n = 2 + Math.floor(random() * 3);
            product.variants = Array.from({ length: n }, (_, k) => ({
                id: \`\${id}.\${k + 1}\`,
                sku: \`\${product.sku}-\${sized ? SIZES[k] : COLOR_NAMES[(color + k) % 8].toUpperCase().slice(0, 3)}\`,
                name: sized ? \`Size \${SIZES[k]}\` : COLOR_NAMES[(color + k) % 8],
                category,
                status,
                price: roundPrice(base * (1 + k * 0.08)),
                stock: stockOf(random),
                updated,
                color: sized ? color : (color + k) % 8,
                parentId: id,
            }));
            rollUp(product);
        }
        out[i] = product;
    }
    return out;
};

const stockOf = (random: () => number) => {
    const r = random();
    if (r < 0.05) return 0;
    if (r < 0.15) return 1 + Math.floor(random() * LOW_STOCK);
    return LOW_STOCK + 1 + Math.floor(random() ** 2 * 400);
};

/** A parent with variants shows the lowest variant price and their total stock. */
export const rollUp = (product: Product): Product => {
    const v = product.variants;
    if (!v?.length) return product;
    let price = Infinity;
    let stock = 0;
    for (const x of v) {
        price = Math.min(price, x.price);
        stock += x.stock;
    }
    product.price = price;
    product.stock = stock;
    return product;
};

/** Older entries for a product, made up from its id; the app adds the session's own on top. */
export const pastHistory = (p: Product): HistoryEntry[] => {
    let seed = 0;
    for (let i = 0; i < p.id.length; i++) seed = (seed * 31 + p.id.charCodeAt(i)) | 0;
    const random = seededRandom(Math.abs(seed) + 1);
    const n = 2 + Math.floor(random() * 4);
    const out: HistoryEntry[] = [];
    let at = p.updated.getTime();
    for (let k = 0; k < n; k++) {
        const r = random();
        const what =
            k === n - 1
                ? "Created"
                : r < 0.4
                  ? \`Price \${money.format(p.price * (0.9 + random() * 0.2))} to \${money.format(p.price)}\`
                  : r < 0.8
                    ? \`Stock restocked by \${10 + Math.floor(random() * 90)}\`
                    : "Description changed";
        out.push({ at: new Date(at), what, who: pick(random, PEOPLE) });
        at -= Math.floor((2 + random() * 40) * DAY);
    }
    return out;
};

export const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** A square thumbnail per category letter and color, as an SVG data URL, built once each. */
const thumbs = new Map<string, string>();
export const thumbnail = (category: Category, color: number): string => {
    const key = \`\${category}:\${color}\`;
    let url = thumbs.get(key);
    if (!url) {
        const fill = SWATCHES[color];
        const svg =
            \`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">\` +
            \`<rect width="64" height="64" rx="12" fill="\${fill}"/>\` +
            \`<circle cx="46" cy="18" r="10" fill="#fff" fill-opacity=".35"/>\` +
            \`<text x="32" y="44" font-family="Arial,sans-serif" font-size="30" font-weight="700" \` +
            \`text-anchor="middle" fill="#fff">\${category[0]}</text></svg>\`;
        url = \`data:image/svg+xml;utf8,\${encodeURIComponent(svg)}\`;
        thumbs.set(key, url);
    }
    return url;
};

/** Finds a product or variant by id. */
export const findProduct = (
    products: readonly Product[],
    index: ReadonlyMap<string, number>,
    id: string,
): Product | undefined => {
    const dot = id.indexOf(".");
    const parent = products[index.get(dot < 0 ? id : id.slice(0, dot)) ?? -1];
    if (!parent || dot < 0) return parent;
    return parent.variants?.find((v) => v.id === id);
};

/**
 * Returns \`products\` with the rows in \`changes\` replaced by \`change(row)\`; parents of changed
 * variants roll up again. One array copy for any number of changes.
 */
export const applyChanges = (
    products: readonly Product[],
    index: ReadonlyMap<string, number>,
    ids: Iterable<string>,
    change: (row: Product) => Product,
): Product[] => {
    const next = products.slice();
    for (const id of ids) {
        const dot = id.indexOf(".");
        const at = index.get(dot < 0 ? id : id.slice(0, dot));
        if (at === undefined) continue;
        const parent = next[at];
        if (dot < 0) {
            const changed = change(parent);
            // Product fields a parent carries for its variants.
            next[at] = parent.variants
                ? rollUp({
                      ...changed,
                      variants: parent.variants.map((v) => ({
                          ...v,
                          category: changed.category,
                          status: changed.status,
                          updated: changed.updated,
                      })),
                  })
                : changed;
        } else {
            next[at] = rollUp({
                ...parent,
                updated: new Date(),
                variants: parent.variants!.map((v) => (v.id === id ? change(v) : v)),
            });
        }
    }
    return next;
};

/** A save to the fake server: 250 to 650 ms, rejected while failures are on. */
export const serverSave = (fail: boolean): Promise<void> =>
    new Promise((resolve, reject) =>
        setTimeout(
            () => (fail ? reject(new Error("Server refused the change")) : resolve()),
            250 + Math.random() * 400,
        ),
    );
`;export{e as default};