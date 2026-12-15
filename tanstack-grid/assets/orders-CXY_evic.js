var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Order {
    id: number;
    date: Date;
    region: string;
    rep: string;
    channel: string;
    category: string;
    product: string;
    units: number;
    revenue: number;
    margin: number;
}

// Largest first; each region sells about 1/k^1.2 of the first, so a few stay under $1M.
export const REGIONS = [
    "California",
    "Northeast",
    "Great Lakes",
    "Southeast",
    "Mid-Atlantic",
    "Southwest",
    "Northwest",
    "Gulf Coast",
    "Mountain",
    "Plains",
    "Appalachia",
    "Alaska & Hawaii",
] as const;
const REGION_SHARE = REGIONS.map((_, k) => 1 / (k + 1) ** 1.2);

const FIRST = ["Ava", "Ben", "Cleo", "Dev", "Esme", "Finn", "Gia", "Hugo", "Ines", "Jude"];
const LAST = ["Okafor", "Lind", "Moreau", "Tanaka", "Silva", "Novak", "Reyes", "Haas"];
// Three reps per region.
const REPS = REGIONS.map((_, r) =>
    [0, 1, 2].map(
        (k) => \`\${FIRST[(r * 3 + k) % FIRST.length]} \${LAST[(r * 5 + k * 3) % LAST.length]}\`,
    ),
);

export const CHANNELS = ["Web shop", "Subscription", "Marketplace", "Wholesale"] as const;
const CHANNEL_SHARE = [0.48, 0.27, 0.18, 0.07];

interface Product {
    name: string;
    category: string;
    price: number;
    margin: number;
}
const PRODUCTS: readonly Product[] = [
    { name: "House Blend 1 lb", category: "Coffee", price: 16, margin: 0.48 },
    { name: "Ethiopia Yirgacheffe", category: "Coffee", price: 21, margin: 0.44 },
    { name: "Colombia Huila", category: "Coffee", price: 19, margin: 0.46 },
    { name: "Decaf Swiss Water", category: "Coffee", price: 18, margin: 0.4 },
    { name: "Espresso Roast 2 lb", category: "Coffee", price: 32, margin: 0.42 },
    { name: "Sencha", category: "Tea", price: 14, margin: 0.55 },
    { name: "Earl Grey", category: "Tea", price: 12, margin: 0.57 },
    { name: "Chai Blend", category: "Tea", price: 13, margin: 0.52 },
    { name: "Pour-over Kit", category: "Equipment", price: 45, margin: 0.24 },
    { name: "Burr Grinder", category: "Equipment", price: 129, margin: 0.18 },
    { name: "French Press", category: "Equipment", price: 35, margin: 0.26 },
    { name: "Gooseneck Kettle", category: "Equipment", price: 69, margin: 0.21 },
    { name: "Stoneware Mug", category: "Merch", price: 15, margin: 0.36 },
    { name: "Canvas Tote", category: "Merch", price: 18, margin: 0.33 },
];
// Coffee sells most, equipment least.
const PRODUCT_SHARE = [9, 6, 6, 4, 5, 3, 3, 3, 2, 1, 2, 1, 2, 1];

const DAY = 86_400_000;
const DAYS = 730;

/** Picks an index with chance proportional to its weight. */
const weighted = (random: () => number, weights: readonly number[], sum: number): number => {
    let r = random() * sum;
    for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r < 0) return i;
    }
    return weights.length - 1;
};
const total = (w: readonly number[]) => w.reduce((a, b) => a + b, 0);
const REGION_SUM = total(REGION_SHARE);
const CHANNEL_SUM = total(CHANNEL_SHARE);
const PRODUCT_SUM = total(PRODUCT_SHARE);

/** Midnight today, so "This quarter" always holds orders. */
export const today = (): number => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

/** Fills \`rows[start, end)\` with the orders of the last two years, newest more often. */
export function fillOrders(rows: Order[], start: number, end: number, until: number): void {
    for (let i = start; i < end; i++) {
        const random = seededRandom(i + 7);
        const region = weighted(random, REGION_SHARE, REGION_SUM);
        const channel = weighted(random, CHANNEL_SHARE, CHANNEL_SUM);
        const product = PRODUCTS[weighted(random, PRODUCT_SHARE, PRODUCT_SUM)];
        const units =
            channel === 3 ? 6 + Math.floor(random() * 14) : 1 + Math.floor(random() ** 2 * 4);
        const discount = channel === 3 ? 0.7 : channel === 1 ? 0.9 : 1;
        rows[i] = {
            id: i + 1,
            date: new Date(until - Math.floor(DAYS * random() ** 1.2) * DAY),
            region: REGIONS[region],
            rep: pick(random, REPS[region]),
            channel: CHANNELS[channel],
            category: product.category,
            product: product.name,
            units,
            revenue: Math.round(units * product.price * discount * 100) / 100,
            margin: Math.round((product.margin + (random() - 0.5) * 0.12) * 1000) / 1000,
        };
    }
}
`;export{e as default};