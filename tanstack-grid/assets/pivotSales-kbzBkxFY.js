var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface PivotSale {
    id: number;
    region: string;
    country: string;
    category: string;
    product: string;
    channel: string;
    quantity: number;
    price: number;
    revenue: number;
    date: Date;
}

export const REGIONS = ["North", "South", "East", "West", "Central"];
export const COUNTRIES = [
    "Canada",
    "Mexico",
    "Brazil",
    "Germany",
    "France",
    "Czechia",
    "Japan",
    "India",
];
export const CATEGORIES = ["Computers", "Displays", "Accessories", "Mobile", "Network"];
// Each product belongs to the category at the same index modulo the categories.
export const PRODUCTS = [
    "Laptop",
    "Monitor",
    "Keyboard",
    "Phone",
    "Router",
    "Desktop",
    "Projector",
    "Mouse",
    "Tablet",
    "Switch",
    "Workstation",
    "TV",
    "Headset",
    "Watch",
    "Access point",
];
export const CHANNELS = ["Online", "Store", "Partner"];
const PRICE = [1200, 300, 60, 800, 150, 900, 700, 30, 500, 250, 2500, 1100, 90, 350, 200];
const START = Date.UTC(2023, 0, 1);
const DAY = 86_400_000;
// Three years of orders, busier later: growth shows up in a year-over-year pivot.
const DAYS = 3 * 365;

/** Row \`i\`; the same \`i\` gives the same row on any thread. */
export const saleAt = (i: number): PivotSale => {
    const random = seededRandom(i + 7);
    const p = Math.floor(random() * PRODUCTS.length);
    const quantity = 1 + Math.floor(random() * 12);
    const price = Math.round(PRICE[p] * (0.8 + random() * 0.4) * 100) / 100;
    const day = Math.floor(Math.sqrt(random()) * DAYS);
    return {
        id: i + 1,
        region: pick(random, REGIONS),
        country: pick(random, COUNTRIES),
        category: CATEGORIES[p % CATEGORIES.length],
        product: PRODUCTS[p],
        channel: pick(random, CHANNELS),
        quantity,
        price,
        revenue: Math.round(quantity * price * 100) / 100,
        date: new Date(START + day * DAY),
    };
};

/** Fills \`rows[start, end)\`. */
export const fillPivotSales = (rows: PivotSale[], start: number, end: number): void => {
    for (let i = start; i < end; i++) rows[i] = saleAt(i);
};

export const SALES_INTERN_HINTS = [
    { id: "region", dict: REGIONS },
    { id: "country", dict: COUNTRIES },
    { id: "category", dict: CATEGORIES },
    { id: "product", dict: PRODUCTS },
    { id: "channel", dict: CHANNELS },
];

export const SALES_SCHEMA: Array<{ id: string; kind: "int32" | "float64" | "timestamp" }> = [
    { id: "id", kind: "int32" },
    { id: "quantity", kind: "int32" },
    { id: "price", kind: "float64" },
    { id: "revenue", kind: "float64" },
    { id: "date", kind: "timestamp" },
];
`;export{e as default};