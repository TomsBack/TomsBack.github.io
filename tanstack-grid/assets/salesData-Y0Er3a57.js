var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Region {
    id: string;
    name: string;
    manager: string;
    customers: number;
    orders: number;
    sales: number;
}

export interface Customer {
    id: string;
    name: string;
    region: string;
    segment: string;
    orders: number;
    sales: number;
}

export interface Order {
    id: string;
    customerId: string;
    customer: string;
    region: string;
    /** Months since January 2024, 0 to 23. */
    month: number;
    date: Date;
    product: string;
    quantity: number;
    total: number;
    status: string;
}

const REGIONS: ReadonlyArray<[string, string]> = [
    ["North", "Mara Quill"],
    ["South", "Tomas Reyes"],
    ["East", "Ines Holt"],
    ["West", "Pavel Novak"],
    ["Central", "Lena Brandt"],
    ["Coast", "Owen Hale"],
    ["Highlands", "Rita Sousa"],
    ["Islands", "Ken Ito"],
];
const SEGMENTS = ["Retail", "Wholesale", "Online", "Public"];
const FIRST = [
    "Blue",
    "Oak",
    "Swift",
    "Bright",
    "Stone",
    "Pine",
    "Silver",
    "River",
    "Maple",
    "Iron",
];
const SECOND = ["Supply", "Works", "Trading", "Goods", "Outfitters", "Market", "Depot", "Labs"];
const PRODUCTS: ReadonlyArray<[string, number]> = [
    ["Desk", 349],
    ["Chair", 189],
    ["Lamp", 45],
    ["Shelf", 129],
    ["Cabinet", 279],
    ["Rug", 99],
    ["Monitor arm", 79],
    ["Whiteboard", 149],
    ["Sofa", 899],
    ["Stool", 59],
];
const STATUSES = ["Open", "Packed", "Shipped", "Delivered", "Returned"];

export const MONTHS = 24;
const START_YEAR = 2024;
const monthName = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
});
export const monthStart = (month: number): Date => new Date(Date.UTC(START_YEAR, month, 1));
export const monthLabel = (month: number): string => monthName.format(monthStart(month));

export interface SalesData {
    regions: Omit<Region, "customers" | "orders" | "sales">[];
    customers: Omit<Customer, "orders" | "sales">[];
    orders: Order[];
}

/** Seeded regions, customers and orders; about 4 ms for 25,000 orders. */
export function makeSalesData(customerCount: number, orderCount: number): SalesData {
    const random = seededRandom(7);
    const regions = REGIONS.map(([name, manager]) => ({ id: name.toLowerCase(), name, manager }));
    const customers = Array.from({ length: customerCount }, (_, i) => {
        const region = pick(random, regions);
        return {
            id: \`c\${i + 1}\`,
            name: \`\${pick(random, FIRST)} \${pick(random, SECOND)} \${i + 1}\`,
            region: region.name,
            segment: pick(random, SEGMENTS),
        };
    });
    const orders = new Array<Order>(orderCount);
    for (let i = 0; i < orderCount; i++) {
        // Bigger customers order more often: the square skews toward low indexes.
        const customer = customers[Math.floor(random() * random() * customerCount)];
        const month = Math.floor(random() * MONTHS);
        const [product, price] = pick(random, PRODUCTS);
        const quantity = 1 + Math.floor(random() * 12);
        orders[i] = {
            id: \`o\${10001 + i}\`,
            customerId: customer.id,
            customer: customer.name,
            region: customer.region,
            month,
            date: new Date(Date.UTC(START_YEAR, month, 1 + Math.floor(random() * 28))),
            product,
            quantity,
            total: quantity * price,
            status: pick(random, STATUSES),
        };
    }
    return { regions, customers, orders };
}
`;export{e as default};