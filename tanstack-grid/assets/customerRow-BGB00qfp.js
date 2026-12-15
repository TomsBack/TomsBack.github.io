var e=`// A customer as the module shows it: the shared entity plus account fields, all from the id, so the
// workers, the search worker and the detail panel build the same row without sharing memory.
import { type Customer, customer, hash01 } from "../../data/entities";

export const STATUSES = ["Active", "On hold", "Closed"] as const;
export type CustomerStatus = (typeof STATUSES)[number];

export const OWNERS = [
    "Alma Reyes",
    "Bruno Weiss",
    "Chloe Martin",
    "David Holm",
    "Elif Kaya",
    "Felix Novotny",
    "Grace Okafor",
    "Hana Mori",
] as const;

export interface CustomerRow {
    readonly id: number;
    readonly code: string;
    readonly name: string;
    readonly company: string | null;
    readonly segment: Customer["segment"];
    readonly country: Customer["country"];
    readonly region: Customer["region"];
    readonly since: Date;
    readonly creditLimit: number;
    /** Unpaid invoices. */
    readonly balance: number;
    readonly orders: number;
    readonly lastOrder: Date | null;
    readonly status: CustomerStatus;
    readonly owner: string;
    readonly email: string;
    /** 1 to 5 stars from the account owner. */
    readonly rating: number;
}

const DAY_MS = 86_400_000;
const TODAY = Date.UTC(2026, 11, 11);

const slug = (text: string) =>
    text
        .normalize("NFD")
        .replace(/\\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z]+/g, ".");

export function customerRow(id: number): CustomerRow {
    const c = customer(id);
    const orders = Math.floor(hash01(71, id, 1) ** 2 * (c.segment === "Consumer" ? 30 : 400));
    const status: CustomerStatus =
        hash01(71, id, 2) < 0.06 ? "Closed" : hash01(71, id, 3) < 0.05 ? "On hold" : "Active";
    const limit = c.creditLimit || 2_000;
    const balance =
        orders === 0
            ? 0
            : Math.round(hash01(71, id, 4) * limit * (status === "On hold" ? 1.4 : 0.9));
    const days = Math.floor(hash01(71, id, 5) ** 3 * 900);
    const domain = c.company ? \`\${slug(c.company).replace(/\\.$/, "")}.example\` : "mail.example";
    return {
        id,
        code: c.code,
        name: c.name,
        company: c.company,
        segment: c.segment,
        country: c.country,
        region: c.region,
        since: c.since,
        creditLimit: c.creditLimit,
        balance,
        orders,
        lastOrder:
            orders === 0 ? null : new Date(Math.max(c.since.getTime(), TODAY - days * DAY_MS)),
        status,
        owner: OWNERS[Math.floor(hash01(71, id, 6) * OWNERS.length)],
        email: \`\${slug(c.name)}\${id % 97}@\${domain}\`,
        rating: 1 + Math.floor(hash01(71, id, 7) * 5),
    };
}

export interface CustomerOrder {
    readonly id: string;
    readonly placed: Date;
    readonly items: number;
    readonly total: number;
    readonly status: "Delivered" | "Shipped" | "Packing" | "Cancelled";
}

/** The customer's latest orders, newest first, for the detail panel. */
export function recentOrders(row: CustomerRow, count = 12): CustomerOrder[] {
    const n = Math.min(count, row.orders);
    const last = row.lastOrder?.getTime() ?? TODAY;
    const out: CustomerOrder[] = [];
    let at = last;
    for (let i = 0; i < n; i++) {
        const x = hash01(73, row.id * 31 + i, 1);
        const items = 1 + Math.floor(x * (row.segment === "Consumer" ? 4 : 40));
        out.push({
            id: \`\${row.code.slice(1)}-\${String(row.orders - i).padStart(3, "0")}\`,
            placed: new Date(at),
            items,
            total: Math.round(items * (12 + hash01(73, row.id * 31 + i, 2) * 180) * 100) / 100,
            status:
                i === 0 && x < 0.5
                    ? "Packing"
                    : i < 2 && x < 0.7
                      ? "Shipped"
                      : x < 0.04
                        ? "Cancelled"
                        : "Delivered",
        });
        at -= (2 + Math.floor(hash01(73, row.id * 31 + i, 3) * 40)) * DAY_MS;
    }
    return out;
}
`;export{e as default};