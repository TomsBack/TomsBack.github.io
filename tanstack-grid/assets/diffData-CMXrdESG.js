var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Item {
    sku: string;
    name: string;
    category: string;
    supplier: string;
    price: number;
    stock: number;
    rating: number;
}

/** Fields compared between the versions, in column order. */
export const FIELDS = ["name", "category", "supplier", "price", "stock", "rating"] as const;
export type Field = (typeof FIELDS)[number];

/** One key's place in both versions; null where a version lacks it. */
export interface Pair {
    key: string;
    left: Item | null;
    right: Item | null;
    /** Fields whose values differ, when both versions have the key. */
    changed: ReadonlySet<Field>;
}

export type Status = "same" | "changed" | "added" | "removed";

/** What one grid shows for a pair: its version's item, or a gap where the other has one. */
export interface SideRow {
    key: string;
    item: Item | null;
    status: Status;
    changed: ReadonlySet<Field>;
}

const NOUNS = ["Bolt", "Hinge", "Bracket", "Clamp", "Panel", "Valve", "Gasket", "Spring", "Lever"];
const ADJECTIVES = ["Steel", "Brass", "Compact", "Heavy", "Slim", "Coated", "Long", "Twin"];
const CATEGORIES = ["Hardware", "Plumbing", "Electrical", "Fasteners", "Tools", "Storage"];
const SUPPLIERS = ["Norvik", "Calder", "Tessa Parts", "Brightline", "Oakmont", "Riva Supply"];
const NO_FIELDS: ReadonlySet<Field> = new Set();

const skuOf = (n: number) => \`SKU-\${String(n).padStart(6, "0")}\`;

const makeItem = (random: () => number, n: number): Item => ({
    sku: skuOf(n),
    name: \`\${pick(random, ADJECTIVES)} \${pick(random, NOUNS)} \${n}\`,
    category: pick(random, CATEGORIES),
    supplier: pick(random, SUPPLIERS),
    price: Math.round((2 + random() * 400) * 100) / 100,
    stock: Math.floor(random() * 900),
    rating: Math.round((1 + random() * 4) * 10) / 10,
});

/** The next value of a field, different from \`item\`'s. */
const changeField = (random: () => number, item: Item, field: Field): Item => {
    switch (field) {
        case "name":
            return { ...item, name: \`\${item.name} v2\` };
        case "category":
            return { ...item, category: CATEGORIES[(CATEGORIES.indexOf(item.category) + 1) % 6] };
        case "supplier":
            return { ...item, supplier: SUPPLIERS[(SUPPLIERS.indexOf(item.supplier) + 1) % 6] };
        case "price":
            return { ...item, price: Math.round(item.price * (1.05 + random() * 0.2) * 100) / 100 };
        case "stock":
            return { ...item, stock: item.stock + 1 + Math.floor(random() * 50) };
        case "rating":
            return {
                ...item,
                rating: item.rating >= 4.9 ? 4.5 : Math.round((item.rating + 0.1) * 10) / 10,
            };
    }
};

export const changedFields = (left: Item | null, right: Item | null): ReadonlySet<Field> => {
    if (!left || !right) return NO_FIELDS;
    let out: Set<Field> | null = null;
    for (const f of FIELDS) if (left[f] !== right[f]) (out ??= new Set()).add(f);
    return out ?? NO_FIELDS;
};

export const statusOf = (pair: Pair): Status =>
    pair.left && pair.right
        ? pair.changed.size
            ? "changed"
            : "same"
        : pair.left
          ? "removed"
          : "added";

export const sideRow = (pair: Pair, side: "left" | "right"): SideRow => ({
    key: pair.key,
    item: pair[side],
    status: statusOf(pair),
    changed: pair.changed,
});

/**
 * Two versions of \`count\` items: the right one removes about 2% of rows, adds about 2% and
 * changes one or two fields in about 5%. Aligned by key, in key order.
 */
export function makeVersions(count: number): Pair[] {
    const random = seededRandom(31);
    const pairs: Pair[] = [];
    for (let i = 0; i < count; i++) {
        // Even numbers are the first version's keys; odd ones are free for added rows.
        const left = makeItem(random, i * 2);
        const roll = random();
        let right: Item | null = left;
        if (roll < 0.02) right = null;
        else if (roll < 0.07) {
            right = changeField(random, left, pick(random, FIELDS));
            if (random() < 0.4) right = changeField(random, right, pick(random, FIELDS));
        }
        pairs.push({ key: left.sku, left, right, changed: changedFields(left, right) });
        if (random() < 0.02) {
            const added = makeItem(random, i * 2 + 1);
            pairs.push({ key: added.sku, left: null, right: added, changed: NO_FIELDS });
        }
    }
    return pairs;
}
`;export{e as default};