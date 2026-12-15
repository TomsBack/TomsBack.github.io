var e=`import { serverListMatch, type ServerFilter } from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";

/** An order, or a group row: \`group\` and \`childrenCount\` set, \`amount\` the group's total. */
export interface OrderRow {
    id?: number;
    customer?: string;
    country?: string;
    status?: string;
    amount: number;
    created?: Date;
    group?: string;
    childrenCount?: number;
}

type Order = Required<Omit<OrderRow, "group" | "childrenCount">>;
type Field = keyof Order;

const CUSTOMERS = ["Acme", "Globex", "Initech", "Umbrella", "Stark", "Wayne", "Hooli", "Vandelay"];
const COUNTRIES = ["Austria", "Chile", "Egypt", "Finland", "Ghana", "Japan", "Peru", "Spain"];
const STATUSES = ["New", "Paid", "Shipped", "Returned", "Cancelled"];
export const ORDER_COUNT = 10_000;

const random = seededRandom(23);
const START = Date.UTC(2024, 0, 1);
const ORDERS: readonly Order[] = Array.from({ length: ORDER_COUNT }, (_, i) => ({
    id: 100_001 + i,
    customer: pick(random, CUSTOMERS),
    country: pick(random, COUNTRIES),
    status: pick(random, STATUSES),
    amount: Math.round(random() * 500_000) / 100,
    created: new Date(START + Math.floor(random() * 365) * 86_400_000),
}));

export interface GroupedServerStats {
    requests: number;
    groupRequests: number;
    failed: number;
}

/**
 * A pretend backend that groups: \`groupBy=status,country&groupKeys=["Paid"]\` answers one row per
 * country inside Paid, with the count and total amount of its orders.
 */
export class GroupedServer {
    latencyMs = 300;
    failNext = false;
    stats: GroupedServerStats = { requests: 0, groupRequests: 0, failed: 0 };
    private listeners = new Set<() => void>();

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    getStats = () => this.stats;

    private update(change: Partial<GroupedServerStats>) {
        this.stats = { ...this.stats, ...change };
        for (const l of this.listeners) l();
    }

    setLatency(ms: number) {
        this.latencyMs = ms;
        this.update({});
    }

    setFailNext(fail: boolean) {
        this.failNext = fail;
        this.update({});
    }

    /** \`fetch(url, { signal })\` for \`/api/orders?...\`. */
    fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = new URL(String(input), "http://fake.local");
        const params = url.searchParams;
        const grouped = params.has("groupBy");
        const atGroupLevel =
            grouped &&
            JSON.parse(params.get("groupKeys") ?? "[]").length <
                params.get("groupBy")!.split(",").length;
        this.update({
            requests: this.stats.requests + 1,
            groupRequests: this.stats.groupRequests + (atGroupLevel ? 1 : 0),
        });
        await delay(this.latencyMs, init?.signal ?? undefined);
        if (this.failNext) {
            this.failNext = false;
            this.update({ failed: this.stats.failed + 1 });
            return json({ message: "HTTP 503" }, 503);
        }
        return json(this.query(params));
    };

    private query(params: URLSearchParams) {
        const filter = params.get("filter");
        const search = params.get("q")?.toLowerCase() ?? "";
        let rows: readonly Order[] = filter ? ORDERS.filter(compile(JSON.parse(filter))) : ORDERS;
        if (search)
            rows = rows.filter((r) =>
                [r.customer, r.country, r.status, String(r.id)].some((v) =>
                    v.toLowerCase().includes(search),
                ),
            );
        const groupBy = (params.get("groupBy")?.split(",") ?? []) as Field[];
        const path = JSON.parse(params.get("groupKeys") ?? "[]") as unknown[];
        rows = rows.filter((r) => path.every((key, i) => String(r[groupBy[i]]) === key));
        const sort = parseSort(params.get("sort"));
        let out: OrderRow[];
        if (path.length < groupBy.length) {
            const field = groupBy[path.length];
            const groups = new Map<string, OrderRow>();
            for (const row of rows) {
                const key = String(row[field]);
                let group = groups.get(key);
                if (!group) groups.set(key, (group = { group: key, childrenCount: 0, amount: 0 }));
                group.childrenCount!++;
                group.amount = Math.round((group.amount + row.amount) * 100) / 100;
            }
            // Groups sort by their own column or by the total amount; else by key.
            const own = sort.find((s) => s.field === field || s.field === "amount");
            const by = own?.field === "amount" ? "amount" : "group";
            const dir = own?.dir ?? 1;
            out = [...groups.values()].sort((a, b) =>
                by === "amount"
                    ? (a.amount - b.amount) * dir
                    : a.group!.localeCompare(b.group!) * dir,
            );
        } else out = sortRows(rows, sort);
        const pageSize = Number(params.get("pageSize") ?? params.get("limit") ?? 100);
        const offset = params.has("page")
            ? Number(params.get("page")) * pageSize
            : Number(params.get("offset") ?? 0);
        return { rows: out.slice(offset, offset + pageSize), rowCount: out.length };
    }
}

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const delay = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const abort = () => {
            clearTimeout(timer);
            reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
        };
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", abort);
            resolve();
        }, ms);
        if (signal?.aborted) abort();
        else signal?.addEventListener("abort", abort, { once: true });
    });

const parseSort = (sort: string | null) =>
    (sort ? sort.split(",") : []).map((part) => {
        const [field, direction] = part.split(":");
        return { field: field as Field, dir: direction === "desc" ? -1 : 1 };
    });

function sortRows(rows: readonly Order[], sort: ReturnType<typeof parseSort>): Order[] {
    return rows.slice().sort((a, b) => {
        for (const { field, dir } of sort) {
            const x = a[field];
            const y = b[field];
            const c = typeof x === "string" ? x.localeCompare(y as string) : Number(x) - Number(y);
            if (c !== 0) return c * dir;
        }
        return a.id - b.id;
    });
}

const text = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v ?? ""));

/** The filters this demo's columns build: value lists, text and number rules. */
function compile(filter: ServerFilter): (row: Order) => boolean {
    switch (filter.op) {
        case "and":
        case "or": {
            const tests = filter.filters.map(compile);
            return filter.op === "and"
                ? (row) => tests.every((t) => t(row))
                : (row) => tests.some((t) => t(row));
        }
        case "in":
        case "notIn": {
            const values = new Set(filter.values);
            const keep = filter.op === "in";
            const field = filter.field as Field;
            return (row) => values.has(text(row[field])) === keep;
        }
        case "contains":
        case "notContains":
        case "startsWith":
        case "endsWith": {
            const { op, value } = filter;
            const needle = value.toLowerCase();
            const field = filter.field as Field;
            return (row) => {
                const hay = text(row[field]).toLowerCase();
                if (op === "contains") return hay.includes(needle);
                if (op === "notContains") return !hay.includes(needle);
                return op === "startsWith" ? hay.startsWith(needle) : hay.endsWith(needle);
            };
        }
        case "between": {
            const field = filter.field as Field;
            const from = Number(filter.from);
            const to = Number(filter.to);
            return (row) => Number(row[field]) >= from && Number(row[field]) <= to;
        }
        case "custom":
            return () => true;
        case "hasAny":
        case "hasAll":
        case "hasNone":
        case "isEmpty":
            return (row) => serverListMatch(filter, row[filter.field as Field]);
        default: {
            const { op, value } = filter;
            const field = filter.field as Field;
            const operand = Number(value);
            return (row) => {
                const v = Number(row[field]);
                if (Number.isNaN(operand))
                    return (text(row[field]) === String(value)) === (op === "eq");
                return op === "eq"
                    ? v === operand
                    : op === "neq"
                      ? v !== operand
                      : op === "lt"
                        ? v < operand
                        : op === "lte"
                          ? v <= operand
                          : op === "gt"
                            ? v > operand
                            : v >= operand;
            };
        }
    }
}
`;export{e as default};