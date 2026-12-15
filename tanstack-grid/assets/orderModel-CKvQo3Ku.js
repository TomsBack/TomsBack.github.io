var e=`// What an order is: its fields, the fixed lists its text columns use, and its lines, rebuilt
// from the order id alone so the worker, the detail panel and the print view agree.
import { hash01, PRODUCT_COUNT, WAREHOUSES } from "../../../data/entities";

export const STATUSES = [
    "Draft",
    "Confirmed",
    "Picking",
    "Shipped",
    "Delivered",
    "On hold",
    "Cancelled",
    "Returned",
] as const;
export type OrderStatus = (typeof STATUSES)[number];

/** Where an order may go next; the bulk menu and the detail panel offer only these. */
export const NEXT_STATUSES: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
    Draft: ["Confirmed", "Cancelled"],
    Confirmed: ["Picking", "On hold", "Cancelled"],
    Picking: ["Shipped", "On hold", "Cancelled"],
    Shipped: ["Delivered", "Returned"],
    Delivered: ["Returned"],
    "On hold": ["Confirmed", "Cancelled"],
    Cancelled: ["Draft"],
    Returned: [],
};

/** Statuses an order still needs work in. */
export const OPEN_STATUSES: readonly OrderStatus[] = ["Draft", "Confirmed", "Picking", "On hold"];

export const CHANNELS = ["Web", "Phone", "Store", "Partner", "Marketplace"] as const;
export const PRIORITIES = ["Standard", "Express", "Next day"] as const;
export type OrderPriority = (typeof PRIORITIES)[number];

/** Days a priority promises from order to shipment. */
export const PROMISED_DAYS: Readonly<Record<OrderPriority, number>> = {
    Standard: 5,
    Express: 2,
    "Next day": 1,
};

export const REPS = [
    "Alena Fiala",
    "Bruno Weiss",
    "Carla Mendes",
    "David Ito",
    "Elsa Lind",
    "Felix Duval",
    "Gita Rao",
    "Hana Kral",
    "Ivo Petrov",
    "Julia Costa",
    "Karel Benes",
    "Lucia Ferro",
    "Mila Horak",
    "Noah Brandt",
    "Olga Sato",
    "Pavel Zeman",
    "Rita Gomes",
    "Simon Holt",
    "Tara Singh",
    "Viktor Ruzicka",
] as const;

export const WAREHOUSE_NAMES = WAREHOUSES.map((w) => w.name);

/** The demo's "today": data ends here, so every load shows the same picture. */
export const TODAY = Date.UTC(2026, 11, 10);
export const FIRST_DAY = Date.UTC(2019, 0, 1);
export const DAY = 86_400_000;

/** "2026-12" for every month from the first order to today, oldest first. */
export const MONTHS: readonly string[] = (() => {
    const out: string[] = [];
    const end = new Date(TODAY);
    for (let d = new Date(FIRST_DAY); d <= end; d.setUTCMonth(d.getUTCMonth() + 1))
        out.push(\`\${d.getUTCFullYear()}-\${String(d.getUTCMonth() + 1).padStart(2, "0")}\`);
    return out;
})();

/** One order as the grid shows it: the columnar source builds these for rows on screen. */
export interface Order {
    readonly id: number;
    readonly orderDate: Date;
    readonly month: string;
    readonly customerId: number;
    readonly customer: string;
    readonly segment: string;
    readonly country: string;
    readonly region: string;
    readonly channel: string;
    readonly status: OrderStatus;
    readonly priority: OrderPriority;
    readonly warehouse: string;
    readonly rep: string;
    readonly lines: number;
    readonly units: number;
    readonly total: number;
    readonly shipDate: Date | null;
    readonly paid: boolean;
}

/** Group rows carry only their key, counts and aggregates. */
export type OrderRow = Order;

export interface OrderLine {
    /** \`<order>-<n>\`, unique across orders. */
    readonly lineId: string;
    readonly productId: number;
    readonly quantity: number;
    readonly unitPrice: number;
    /** Percent off the line, 0 to 30. */
    readonly discount: number;
}

export const lineAmount = (line: Pick<OrderLine, "quantity" | "unitPrice" | "discount">) =>
    Math.round(line.quantity * line.unitPrice * (100 - line.discount)) / 100;

export const linesTotal = (lines: readonly OrderLine[]): number =>
    Math.round(lines.reduce((sum, l) => sum + lineAmount(l), 0) * 100) / 100;

/** Line count of a generated order: mostly small baskets, up to 8 lines. */
export const lineCountOf = (orderId: number): number =>
    1 + Math.floor(hash01(61, orderId, 1) ** 1.6 * 8);

/** Volume discount by segment, in percent. */
export const SEGMENT_DISCOUNT: Readonly<Record<string, number>> = {
    Consumer: 0,
    "Small business": 3,
    Enterprise: 8,
    "Public sector": 5,
};

/**
 * The lines a generated order was placed with. \`priceOf\` reads a product's list price: the
 * worker passes a table of every price, the page calls \`product(id).price\` for a few.
 */
export function generatedLines(
    orderId: number,
    segment: string,
    priceOf: (productId: number) => number,
): OrderLine[] {
    const count = lineCountOf(orderId);
    const discount = SEGMENT_DISCOUNT[segment] ?? 0;
    const lines: OrderLine[] = [];
    for (let k = 0; k < count; k++) {
        const productId = Math.floor(hash01(61, orderId, 10 + k) * PRODUCT_COUNT);
        lines.push({
            lineId: \`\${orderId}-\${k + 1}\`,
            productId,
            quantity: 1 + Math.floor(hash01(61, orderId, 30 + k) ** 3 * 8),
            unitPrice: priceOf(productId),
            discount,
        });
    }
    return lines;
}

/** Order number as people say it: SO-0001234. */
export const orderNumber = (id: number): string => \`SO-\${String(id).padStart(7, "0")}\`;

/** Reads "SO-1234", "so1234" or "1234" as an order id; null otherwise. */
export const parseOrderNumber = (text: string): number | null => {
    const match = /^\\s*(?:so[-\\s]?)?0*(\\d{1,9})\\s*$/i.exec(text);
    if (!match) return null;
    const id = Number(match[1]);
    return id > 0 ? id : null;
};

/** Days between order and shipment past what the priority promised; 0 when on time or open. */
export const daysLate = (order: Pick<Order, "orderDate" | "shipDate" | "priority" | "status">) => {
    const promised = PROMISED_DAYS[order.priority] ?? 5;
    const end = order.shipDate?.getTime() ?? (OPEN_STATUSES.includes(order.status) ? TODAY : NaN);
    if (Number.isNaN(end)) return 0;
    return Math.max(0, Math.round((end - order.orderDate.getTime()) / DAY) - promised);
};
`;export{e as default};