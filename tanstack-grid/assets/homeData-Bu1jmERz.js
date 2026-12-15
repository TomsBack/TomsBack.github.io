var e=`// Today's numbers, made up but stable per day: the same morning shows the same figures.
import type { AtlasLink } from "../../contract";
import {
    CATEGORIES,
    CUSTOMER_COUNT,
    customer,
    hash01,
    PRODUCT_COUNT,
    product,
    REGIONS,
    supplier,
    SUPPLIER_COUNT,
    WAREHOUSES,
} from "../../data/entities";

const DAY_MS = 86_400_000;
export const today = (): number => Math.floor(Date.now() / DAY_MS);

/** Weekdays sell more; Sunday least. */
const weekday = (day: number) => [0.55, 1.05, 1.1, 1.0, 1.08, 1.2, 0.8][(day + 4) % 7];

export interface RegionDay {
    readonly date: Date;
    readonly Europe: number;
    readonly Americas: number;
    readonly "Asia Pacific": number;
}

const REGION_BASE = { Europe: 182_000, Americas: 236_000, "Asia Pacific": 141_000 } as const;

export const regionSales = (day: number, days = 14): RegionDay[] =>
    Array.from({ length: days }, (_, i) => {
        const d = day - (days - 1) + i;
        const row = { date: new Date(d * DAY_MS) } as Record<string, unknown>;
        REGIONS.forEach((region, r) => {
            const noise = 0.85 + hash01(41, d, r) * 0.3;
            row[region] = Math.round(REGION_BASE[region] * weekday(d) * noise);
        });
        return row as unknown as RegionDay;
    });

export interface CategoryDay {
    readonly category: string;
    readonly revenue: number;
    readonly orders: number;
    readonly margin: number;
    readonly trend: readonly number[];
}

export const categorySales = (day: number): CategoryDay[] =>
    CATEGORIES.map((c, i) => {
        const value = (d: number) =>
            Math.round((60_000 + i * 21_000) * weekday(d) * (0.8 + hash01(43, d, i) * 0.4));
        const revenue = value(day);
        return {
            category: c.name,
            revenue,
            orders: Math.round(revenue / (70 + i * 9)),
            margin: Math.round((0.22 + hash01(47, day, i) * 0.2) * 1000) / 10,
            trend: Array.from({ length: 14 }, (_, k) => value(day - 13 + k)),
        };
    });

export type AlertKind = "stock" | "shipment" | "credit" | "payment" | "large-order" | "supplier";
export type AlertSeverity = "high" | "medium" | "low";
export type AlertStatus = "new" | "seen" | "snoozed" | "done";

export interface Alert {
    readonly id: string;
    readonly at: Date;
    readonly kind: AlertKind;
    readonly severity: AlertSeverity;
    /** The thing it is about: a customer, product or shipment, as shown. */
    readonly subject: string;
    /** A number that goes with it: units left, days late, amount over the limit. */
    readonly amount: number;
    readonly link: AtlasLink;
    readonly status: AlertStatus;
}

const KINDS: readonly AlertKind[] = [
    "stock",
    "shipment",
    "credit",
    "payment",
    "large-order",
    "supplier",
];

const severityOf = (kind: AlertKind, x: number): AlertSeverity =>
    x < (kind === "payment" || kind === "credit" ? 0.45 : 0.25)
        ? "high"
        : x < 0.7
          ? "medium"
          : "low";

/** The morning's alerts, newest first. */
export const morningAlerts = (day: number, count = 48): Alert[] => {
    const start = day * DAY_MS + 6 * 3_600_000;
    const out: Alert[] = [];
    for (let i = 0; i < count; i++) {
        const kind = KINDS[Math.floor(hash01(53, day * 100 + i, 1) * KINDS.length)];
        const x = hash01(53, day * 100 + i, 2);
        const at = new Date(start + Math.floor(hash01(53, day * 100 + i, 3) * 4 * 3_600_000));
        const pick = (n: number) => Math.floor(hash01(53, day * 100 + i, 4) * n);
        let subject: string;
        let amount: number;
        let link: AtlasLink;
        switch (kind) {
            case "stock": {
                const p = product(pick(PRODUCT_COUNT));
                const w = WAREHOUSES[p.id % WAREHOUSES.length];
                subject = \`\${p.name} (\${p.sku}), \${w.name}\`;
                amount = 1 + Math.floor(x * 20);
                link = { module: "catalog", params: { productId: p.id } };
                break;
            }
            case "supplier": {
                const p = product(pick(PRODUCT_COUNT));
                subject = \`\${supplier(p.supplierId).name}: \${p.name}\`;
                amount = 2 + Math.floor(x * 12);
                link = { module: "purchasing", params: { productId: p.id } };
                break;
            }
            case "shipment": {
                const id = \`SH-\${String(pick(900_000) + 100_000)}\`;
                subject = \`\${id}, \${WAREHOUSES[pick(WAREHOUSES.length)].name}\`;
                amount = 1 + Math.floor(x * 5);
                link = { module: "operations", params: { shipmentId: id } };
                break;
            }
            default: {
                const c = customer(pick(CUSTOMER_COUNT));
                subject = \`\${c.name} (\${c.code})\`;
                amount =
                    kind === "credit"
                        ? Math.round((500 + x * 9_500) / 10) * 10
                        : kind === "payment"
                          ? Math.round(80 + x * 2_400)
                          : Math.round(12_000 + x * 60_000);
                link =
                    kind === "credit"
                        ? { module: "customers", params: { customerId: c.id } }
                        : { module: "orders", params: { customerId: c.id } };
            }
        }
        out.push({
            id: \`A\${day}-\${i}\`,
            at,
            kind,
            severity: severityOf(kind, x),
            subject,
            amount,
            link,
            status: hash01(53, day * 100 + i, 5) < 0.3 ? "seen" : "new",
        });
    }
    return out.sort((a, b) => b.at.getTime() - a.at.getTime());
};

export interface Kpi {
    readonly id: "revenue" | "orders" | "average" | "customers" | "late" | "suppliers";
    readonly value: number;
    /** Change against the same weekday a week ago, as a fraction. */
    readonly change: number;
    readonly trend: readonly number[];
    /** A rise is bad news (late shipments). */
    readonly lowerIsBetter?: boolean;
    readonly link?: AtlasLink;
}

export const kpis = (day: number): Kpi[] => {
    const revenueOf = (d: number) => categorySales(d).reduce((sum, c) => sum + c.revenue, 0);
    const ordersOf = (d: number) => categorySales(d).reduce((sum, c) => sum + c.orders, 0);
    const series = (f: (d: number) => number) =>
        Array.from({ length: 14 }, (_, k) => f(day - 13 + k));
    const change = (f: (d: number) => number) => f(day) / f(day - 7) - 1;
    const newCustomers = (d: number) => Math.round(310 * weekday(d) * (0.8 + hash01(59, d) * 0.4));
    const late = (d: number) => Math.round(18 + hash01(61, d) * 30);
    const slow = (d: number) => Math.round(SUPPLIER_COUNT * 0.01 * (0.6 + hash01(67, d) * 0.8));
    const average = (d: number) => revenueOf(d) / ordersOf(d);
    return [
        {
            id: "revenue",
            value: revenueOf(day),
            change: change(revenueOf),
            trend: series(revenueOf),
            link: { module: "orders" },
        },
        {
            id: "orders",
            value: ordersOf(day),
            change: change(ordersOf),
            trend: series(ordersOf),
            link: { module: "orders" },
        },
        { id: "average", value: average(day), change: change(average), trend: series(average) },
        {
            id: "customers",
            value: newCustomers(day),
            change: change(newCustomers),
            trend: series(newCustomers),
            link: { module: "customers" },
        },
        {
            id: "late",
            value: late(day),
            change: change(late),
            trend: series(late),
            lowerIsBetter: true,
            link: { module: "operations" },
        },
        {
            id: "suppliers",
            value: slow(day),
            change: change(slow),
            trend: series(slow),
            lowerIsBetter: true,
            link: { module: "purchasing" },
        },
    ];
};
`;export{e as default};