var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Customer {
    id: string;
    name: string;
    city: string;
    tier: string;
    orders: number;
    total: number;
}

export interface Order {
    id: string;
    customerId: string;
    placed: Date;
    status: string;
    lines: number;
    total: number;
}

export interface Line {
    id: string;
    orderId: string;
    product: string;
    quantity: number;
    unitPrice: number;
    amount: number;
}

export const TIERS = ["Bronze", "Silver", "Gold"] as const;
export const STATUSES = ["Open", "Packed", "Shipped", "Delivered"] as const;
export const PRODUCTS: ReadonlyArray<readonly [string, number]> = [
    ["Desk", 349],
    ["Chair", 189],
    ["Lamp", 45],
    ["Shelf", 129],
    ["Cabinet", 279],
    ["Rug", 99],
    ["Monitor arm", 79],
    ["Whiteboard", 149],
];
const NAMES = ["Harbor", "Juniper", "Cobalt", "Willow", "Summit", "Beacon", "Granite", "Meadow"];
const KINDS = ["Studio", "Clinic", "Bakery", "Books", "Garage", "Office", "School", "Hotel"];
const CITIES = ["Lyon", "Osaka", "Denver", "Porto", "Krakow", "Austin", "Leeds", "Turin"];

const round = (n: number) => Math.round(n * 100) / 100;

/** Three levels of rows with totals that roll up; each level loads on first open, after \`latency\` ms. */
export class OrderStore {
    customers: Customer[];
    private orders = new Map<string, Order[]>();
    private lines = new Map<string, Line[]>();
    private loaded = new Set<string>();
    private listeners = new Set<() => void>();
    /** Bumps on every change, for \`useSyncExternalStore\`. */
    version = 0;

    constructor(
        customerCount: number,
        private latency: number,
    ) {
        const random = seededRandom(11);
        this.customers = [];
        for (let c = 0; c < customerCount; c++) {
            const customerId = \`c\${c + 1}\`;
            const orders: Order[] = [];
            const orderCount = 2 + Math.floor(random() * 10);
            for (let o = 0; o < orderCount; o++) {
                const orderId = \`\${customerId}-o\${o + 1}\`;
                const lines: Line[] = [];
                const lineCount = 1 + Math.floor(random() * 6);
                for (let l = 0; l < lineCount; l++) {
                    const [product, unitPrice] = pick(random, PRODUCTS);
                    const quantity = 1 + Math.floor(random() * 9);
                    lines.push({
                        id: \`\${orderId}-l\${l + 1}\`,
                        orderId,
                        product,
                        quantity,
                        unitPrice,
                        amount: quantity * unitPrice,
                    });
                }
                this.lines.set(orderId, lines);
                orders.push({
                    id: orderId,
                    customerId,
                    placed: new Date(
                        Date.UTC(2025, Math.floor(random() * 12), 1 + Math.floor(random() * 28)),
                    ),
                    status: pick(random, STATUSES),
                    lines: lines.length,
                    total: round(lines.reduce((s, l) => s + l.amount, 0)),
                });
            }
            this.orders.set(customerId, orders);
            this.customers.push({
                id: customerId,
                name: \`\${pick(random, NAMES)} \${pick(random, KINDS)} \${c + 1}\`,
                city: pick(random, CITIES),
                tier: pick(random, TIERS),
                orders: orders.length,
                total: round(orders.reduce((s, o) => s + o.total, 0)),
            });
        }
    }

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    /** Loaded orders of a customer, or null before their first load. */
    ordersOf(customerId: string): Order[] | null {
        return this.loaded.has(customerId) ? this.orders.get(customerId)! : null;
    }

    linesOf(orderId: string): Line[] | null {
        return this.loaded.has(orderId) ? this.lines.get(orderId)! : null;
    }

    /** Loads a customer's orders or an order's lines once, as a server would. */
    load(id: string): Promise<void> {
        if (this.loaded.has(id)) return Promise.resolve();
        return new Promise((resolve) =>
            setTimeout(() => {
                this.loaded.add(id);
                this.changed();
                resolve();
            }, this.latency),
        );
    }

    updateCustomer(id: string, patch: Partial<Customer>): void {
        this.customers = this.customers.map((c) => (c.id === id ? { ...c, ...patch } : c));
        this.changed();
    }

    updateOrder(order: Order, patch: Partial<Order>): void {
        const list = this.orders.get(order.customerId)!;
        this.orders.set(
            order.customerId,
            list.map((o) => (o.id === order.id ? { ...o, ...patch } : o)),
        );
        this.changed();
    }

    /** A line's new quantity or price: its amount, its order's total and its customer's total follow. */
    updateLine(line: Line, patch: Partial<Line>): void {
        const lines = this.lines.get(line.orderId)!.map((l) => {
            if (l.id !== line.id) return l;
            const next = { ...l, ...patch };
            return { ...next, amount: round(next.quantity * next.unitPrice) };
        });
        this.lines.set(line.orderId, lines);
        const customerId = line.orderId.slice(0, line.orderId.indexOf("-"));
        const orders = this.orders
            .get(customerId)!
            .map((o) =>
                o.id === line.orderId
                    ? { ...o, total: round(lines.reduce((s, l) => s + l.amount, 0)) }
                    : o,
            );
        this.orders.set(customerId, orders);
        const total = round(orders.reduce((s, o) => s + o.total, 0));
        this.customers = this.customers.map((c) => (c.id === customerId ? { ...c, total } : c));
        this.changed();
    }

    private changed() {
        this.version++;
        for (const listener of this.listeners) listener();
    }
}
`;export{e as default};