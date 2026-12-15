var e=`import { pick, seededRandom } from "../../data/d3-random";

export const CATEGORIES = [
    "Kitchen",
    "Garden",
    "Office",
    "Outdoor",
    "Lighting",
    "Audio",
    "Toys",
    "Bath",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** The picture's proportions: rows with portrait pictures grow once the picture arrives. */
export type Shape = "portrait" | "landscape" | "square";

export interface Product {
    id: number;
    sku: string;
    name: string;
    brand: string;
    category: Category;
    price: number;
    rating: number;
    reviews: number;
    stock: number;
    description: string;
    shape: Shape;
    hue: number;
}

const ADJECTIVES = [
    "Compact",
    "Classic",
    "Foldable",
    "Wireless",
    "Bamboo",
    "Ceramic",
    "Steel",
    "Linen",
    "Smart",
    "Pocket",
    "Rugged",
    "Studio",
    "Nordic",
    "Travel",
];
const NOUNS: Record<Category, string[]> = {
    Kitchen: ["Kettle", "Pan", "Knife Set", "Spice Rack", "Cutting Board", "Teapot"],
    Garden: ["Planter", "Hose Reel", "Pruner", "Bird Feeder", "Watering Can", "Trellis"],
    Office: ["Desk Lamp", "Notebook", "Monitor Stand", "Pen Case", "Chair Mat", "Organizer"],
    Outdoor: ["Tent", "Camp Stove", "Lantern", "Daypack", "Hammock", "Cooler"],
    Lighting: ["Floor Lamp", "Pendant", "String Lights", "Wall Sconce", "Night Light", "Bulb"],
    Audio: ["Speaker", "Headphones", "Turntable", "Soundbar", "Earbuds", "Radio"],
    Toys: ["Puzzle", "Building Set", "Kite", "Plush Bear", "Train Set", "Yo-yo"],
    Bath: ["Towel Set", "Bath Mat", "Soap Dish", "Shower Caddy", "Robe", "Mirror"],
};
const BRANDS = [
    "Arbor",
    "Brightline",
    "Copperleaf",
    "Driftwood",
    "Everfield",
    "Foxglove",
    "Granite & Co",
    "Harbor",
    "Ironbark",
    "Juniper",
];
const SENTENCES = [
    "Built to last through daily use.",
    "Ships flat and sets up in minutes without tools.",
    "The finish resists stains and wipes clean with a damp cloth.",
    "Sized for small apartments and shared spaces.",
    "Made from recycled materials where possible.",
    "Comes with a two-year warranty and free returns.",
    "Pairs with the rest of the range in the same color.",
    "Weighs less than a kilogram, so it travels well.",
    "Each piece is checked by hand before it leaves the workshop.",
    "Replacement parts stay available for at least ten years.",
    "Tested for safety to the current European standards.",
    "Packed in plastic-free cardboard.",
];
const SHAPES: Shape[] = ["portrait", "landscape", "square", "square"];

/** \`count\` products from one seed; about 15 ms for 50,000. */
export function makeProducts(count: number, seed = 42): Product[] {
    const random = seededRandom(seed);
    const out = new Array<Product>(count);
    for (let i = 0; i < count; i++) {
        const category = pick(random, CATEGORIES);
        // Most descriptions are a line; one in five runs to a paragraph.
        const long = random() < 0.2;
        const sentences = long ? 3 + Math.floor(random() * 5) : 1;
        let description = "";
        for (let s = 0; s < sentences; s++) description += (s ? " " : "") + pick(random, SENTENCES);
        out[i] = {
            id: i + 1,
            sku: \`SKU-\${String(100_000 + i)}\`,
            name: \`\${pick(random, ADJECTIVES)} \${pick(random, NOUNS[category])}\`,
            brand: pick(random, BRANDS),
            category,
            price: Math.round((5 + random() * random() * 600) * 100) / 100,
            rating: Math.round((2.5 + random() * 2.5) * 10) / 10,
            reviews: Math.floor(random() * random() * 4000),
            stock: random() < 0.08 ? 0 : Math.floor(random() * 250),
            description,
            shape: pick(random, SHAPES),
            hue: Math.floor(random() * 360),
        };
    }
    return out;
}
`;export{e as default};