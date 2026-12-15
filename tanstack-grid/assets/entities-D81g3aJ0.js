var e=`// Shared, deterministic entities: any module builds the same customer, product or warehouse from
// its index, so modules link to each other without sharing loaded arrays.

export const CUSTOMER_COUNT = 1_000_000;
export const PRODUCT_COUNT = 50_000;
export const SUPPLIER_COUNT = 2_000;
export const WAREHOUSES = [
    { id: 0, name: "Rotterdam", country: "Netherlands", region: "Europe" },
    { id: 1, name: "Hamburg", country: "Germany", region: "Europe" },
    { id: 2, name: "Brno", country: "Czechia", region: "Europe" },
    { id: 3, name: "Lyon", country: "France", region: "Europe" },
    { id: 4, name: "Memphis", country: "USA", region: "Americas" },
    { id: 5, name: "Reno", country: "USA", region: "Americas" },
    { id: 6, name: "Toronto", country: "Canada", region: "Americas" },
    { id: 7, name: "Sao Paulo", country: "Brazil", region: "Americas" },
    { id: 8, name: "Singapore", country: "Singapore", region: "Asia Pacific" },
    { id: 9, name: "Osaka", country: "Japan", region: "Asia Pacific" },
    { id: 10, name: "Sydney", country: "Australia", region: "Asia Pacific" },
    { id: 11, name: "Pune", country: "India", region: "Asia Pacific" },
] as const;

export type Warehouse = (typeof WAREHOUSES)[number];

export const REGIONS = ["Europe", "Americas", "Asia Pacific"] as const;
export const COUNTRIES = [
    "Netherlands",
    "Germany",
    "Czechia",
    "France",
    "Poland",
    "Spain",
    "USA",
    "Canada",
    "Brazil",
    "Mexico",
    "Singapore",
    "Japan",
    "Australia",
    "India",
] as const;
export const SEGMENTS = ["Consumer", "Small business", "Enterprise", "Public sector"] as const;
export const CATEGORIES = [
    { name: "Outdoor", subcategories: ["Tents", "Backpacks", "Lamps", "Stoves"] },
    { name: "Home", subcategories: ["Kitchen", "Lighting", "Storage", "Textiles"] },
    { name: "Office", subcategories: ["Chairs", "Desks", "Paper", "Writing"] },
    { name: "Tech", subcategories: ["Audio", "Cables", "Chargers", "Keyboards"] },
    { name: "Garden", subcategories: ["Tools", "Seeds", "Planters", "Hoses"] },
] as const;

const FIRST = [
    "Ada",
    "Ben",
    "Clara",
    "Dan",
    "Eva",
    "Filip",
    "Greta",
    "Hugo",
    "Iris",
    "Jan",
    "Kim",
    "Lena",
    "Marek",
    "Nina",
    "Oskar",
    "Petra",
    "Quinn",
    "Rosa",
    "Sam",
    "Tereza",
];
const LAST = [
    "Novak",
    "Berg",
    "Silva",
    "Tanaka",
    "Moreau",
    "Kowalski",
    "Fischer",
    "Rossi",
    "Patel",
    "Nguyen",
    "Svoboda",
    "Larsen",
    "Dvorak",
    "Ortiz",
    "Meyer",
    "Kato",
];
const COMPANY = ["Works", "Studio", "Labs", "Supply", "Group", "Partners", "Trading", "Goods"];
const ADJECTIVE = [
    "Light",
    "Trail",
    "Urban",
    "Classic",
    "Compact",
    "Pro",
    "Eco",
    "Nordic",
    "Solid",
    "Smart",
];

/** A stable number in [0, 1) for (seed, index, salt); no state, so any index is O(1). */
export function hash01(seed: number, index: number, salt = 0): number {
    let t = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0;
    t = Math.imul(t ^ (t >>> 16), 0x7feb352d);
    t = Math.imul(t ^ (t >>> 15), 0x846ca68b);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

const pickAt = <V>(values: readonly V[], seed: number, index: number, salt: number): V =>
    values[Math.floor(hash01(seed, index, salt) * values.length)];

export interface Customer {
    readonly id: number;
    readonly code: string;
    readonly name: string;
    readonly company: string | null;
    readonly segment: (typeof SEGMENTS)[number];
    readonly country: (typeof COUNTRIES)[number];
    readonly region: (typeof REGIONS)[number];
    readonly since: Date;
    readonly creditLimit: number;
}

/** The region of each country in \`COUNTRIES\`. */
export const REGION_OF: Record<string, (typeof REGIONS)[number]> = {
    Netherlands: "Europe",
    Germany: "Europe",
    Czechia: "Europe",
    France: "Europe",
    Poland: "Europe",
    Spain: "Europe",
    USA: "Americas",
    Canada: "Americas",
    Brazil: "Americas",
    Mexico: "Americas",
    Singapore: "Asia Pacific",
    Japan: "Asia Pacific",
    Australia: "Asia Pacific",
    India: "Asia Pacific",
};

export function customer(id: number): Customer {
    const name = \`\${pickAt(FIRST, 11, id, 1)} \${pickAt(LAST, 11, id, 2)}\`;
    const segment = pickAt(SEGMENTS, 11, id, 3);
    const country = pickAt(COUNTRIES, 11, id, 4);
    const company =
        segment === "Consumer" ? null : \`\${pickAt(LAST, 11, id, 5)} \${pickAt(COMPANY, 11, id, 6)}\`;
    const since = new Date(
        Date.UTC(2012, 0, 1) + Math.floor(hash01(11, id, 7) * 4700) * 86_400_000,
    );
    const creditLimit =
        segment === "Consumer" ? 0 : 1000 * (1 + Math.floor(hash01(11, id, 8) * 200));
    return {
        id,
        code: \`C\${String(id).padStart(7, "0")}\`,
        name,
        company,
        segment,
        country,
        region: REGION_OF[country],
        since,
        creditLimit,
    };
}

export interface Product {
    readonly id: number;
    readonly sku: string;
    readonly name: string;
    readonly category: string;
    readonly subcategory: string;
    readonly price: number;
    readonly cost: number;
    readonly weightKg: number;
    readonly supplierId: number;
    readonly launched: Date;
}

export function product(id: number): Product {
    const cat = CATEGORIES[id % CATEGORIES.length];
    const subcategory = pickAt(cat.subcategories, 23, id, 1);
    const price = Math.round((5 + hash01(23, id, 2) * 495) * 100) / 100;
    const cost = Math.round(price * (0.35 + hash01(23, id, 3) * 0.4) * 100) / 100;
    return {
        id,
        sku: \`\${cat.name.slice(0, 2).toUpperCase()}-\${String(id).padStart(5, "0")}\`,
        name: \`\${pickAt(ADJECTIVE, 23, id, 4)} \${subcategory.replace(/s$/, "")} \${1 + (id % 9)}\`,
        category: cat.name,
        subcategory,
        price,
        cost,
        weightKg: Math.round((0.1 + hash01(23, id, 5) * 24) * 10) / 10,
        supplierId: Math.floor(hash01(23, id, 6) * SUPPLIER_COUNT),
        launched: new Date(
            Date.UTC(2016, 0, 1) + Math.floor(hash01(23, id, 7) * 3600) * 86_400_000,
        ),
    };
}

export interface Supplier {
    readonly id: number;
    readonly name: string;
    readonly country: (typeof COUNTRIES)[number];
    readonly leadTimeDays: number;
}

export function supplier(id: number): Supplier {
    return {
        id,
        name: \`\${pickAt(LAST, 31, id, 1)} \${pickAt(COMPANY, 31, id, 2)}\`,
        country: pickAt(COUNTRIES, 31, id, 3),
        leadTimeDays: 3 + Math.floor(hash01(31, id, 4) * 40),
    };
}
`;export{e as default};