var e=`import {
    type GridPushHandlers,
    type GridPushTransport,
    serverListMatch,
    type ServerFilter,
    type ServerFilterType,
} from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";

export interface Order {
    id: number;
    customer: string;
    country: string;
    status: string;
    amount: number;
    created: Date;
}

const CUSTOMERS = ["Acme", "Globex", "Initech", "Umbrella", "Stark", "Wayne", "Hooli", "Vandelay"];
const COUNTRIES = ["Austria", "Chile", "Egypt", "Finland", "Ghana", "Japan", "Peru", "Spain"];
export const STATUSES = ["New", "Paid", "Shipped", "Returned", "Cancelled"];
export const ORDER_COUNT = 10_000;
export const FACET_LIMIT = 100;

const random = seededRandom(7);
const START = Date.UTC(2024, 0, 1);
export const ORDERS: readonly Order[] = Array.from({ length: ORDER_COUNT }, (_, i) => ({
    id: 100_001 + i,
    customer: \`\${pick(random, CUSTOMERS)} \${1 + Math.floor(random() * 40)}\`,
    country: pick(random, COUNTRIES),
    status: pick(random, STATUSES),
    amount: Math.round(random() * 500_000) / 100,
    created: new Date(START + Math.floor(random() * 365) * 86_400_000),
}));

export interface ServerStats {
    requests: number;
    aborted: number;
    failed: number;
    lastMs: number | null;
    /** Changes pushed to the grid. */
    pushed: number;
}

export interface LoggedRequest {
    url: string;
    aborted: boolean;
    status: number;
}

export type FailureMode = "off" | "next" | "rate";

/**
 * A pretend HTTP backend behind a \`fetch\`-shaped function. It reads only the wire format
 * (\`page\`, \`offset\`, \`sort\`, \`q\`, \`filter\` JSON) with its own evaluator, like a real server.
 */
export class FakeServer {
    latencyMs = 300;
    failure: FailureMode = "off";
    failRate = 0.2;
    failFacets = false;
    /** False leaves \`rowCount\` out of answers, like a backend that never counts. */
    withTotal = true;
    /** Without a total: sends \`estimatedRowCount\`, the count rounded to thousands. */
    withEstimate = false;
    stats: ServerStats = { requests: 0, aborted: 0, failed: 0, lastMs: null, pushed: 0 };
    readonly log: LoggedRequest[] = [];
    private gate: Promise<void> | null = null;
    private listeners = new Set<() => void>();
    private readonly random = seededRandom(11);
    // Saves replace rows here, never in the shared ORDERS.
    private readonly rows: Order[] = ORDERS.slice();
    /** Ms between pushed changes; 0 is off. */
    liveMs = 0;
    private liveTimer: ReturnType<typeof setInterval> | undefined;
    private readonly pushHandlers = new Set<GridPushHandlers>();
    private seq = 0;
    private nextId = 100_001 + ORDER_COUNT;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    getStats = () => this.stats;

    private changed() {
        for (const l of this.listeners) l();
    }

    setLatency(ms: number) {
        this.latencyMs = ms;
        this.changed();
    }

    setFailure(mode: FailureMode) {
        this.failure = mode;
        this.changed();
    }

    setFailFacets(fail: boolean) {
        this.failFacets = fail;
        this.changed();
    }

    setWithTotal(on: boolean, estimate = false) {
        this.withTotal = on;
        this.withEstimate = !on && estimate;
        this.changed();
    }

    /** Holds every answer until the returned function runs (tests, no timers). */
    hold(): () => void {
        let release!: () => void;
        this.gate = new Promise((resolve) => (release = resolve));
        return () => {
            this.gate = null;
            release();
        };
    }

    private update(change: Partial<ServerStats>) {
        this.stats = { ...this.stats, ...change };
        this.changed();
    }

    private shouldFail(): boolean {
        if (this.failure === "next") {
            this.failure = "off";
            return true;
        }
        return this.failure === "rate" && this.random() < this.failRate;
    }

    /** \`fetch(url, { signal })\`: \`/api/orders?...\` and \`/api/orders/facets/:field?search=\`. */
    fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = new URL(String(input), "http://fake.local");
        const signal = init?.signal ?? undefined;
        const entry: LoggedRequest = { url: url.pathname + url.search, aborted: false, status: 0 };
        this.log.push(entry);
        const started = performance.now();
        this.update({ requests: this.stats.requests + 1 });
        try {
            await this.delay(signal);
        } catch (err) {
            entry.aborted = true;
            this.update({ aborted: this.stats.aborted + 1 });
            throw err;
        }
        this.update({ lastMs: Math.round(performance.now() - started) });
        const facets = url.pathname.match(/^\\/api\\/orders\\/facets\\/([^/]+)$/);
        let status = 200;
        let body: unknown;
        if (facets && this.failFacets) {
            status = 503;
            body = { message: "Facets unavailable" };
        } else if (this.shouldFail()) {
            status = 503;
            body = { message: "HTTP 503" };
        } else if (facets) {
            body = this.distinct(
                decodeURIComponent(facets[1]),
                url.searchParams.get("search") ?? "",
            );
        } else if (url.pathname === "/api/orders" && init?.method === "PATCH") {
            body = this.save(JSON.parse(String(init.body)));
        } else if (url.pathname === "/api/orders") {
            body = this.query(url.searchParams);
        } else {
            status = 404;
            body = { message: "Not found" };
        }
        if (status !== 200) this.update({ failed: this.stats.failed + 1 });
        entry.status = status;
        return new Response(JSON.stringify(body), {
            status,
            headers: { "Content-Type": "application/json" },
        });
    };

    private delay(signal?: AbortSignal): Promise<void> {
        const gate = this.gate;
        return new Promise<void>((resolve, reject) => {
            const abort = () => {
                clearTimeout(timer);
                reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
            };
            const done = () => {
                if (signal?.aborted) return;
                signal?.removeEventListener("abort", abort);
                resolve();
            };
            const timer = setTimeout(() => (gate ? void gate.then(done) : done()), this.latencyMs);
            if (signal?.aborted) abort();
            else signal?.addEventListener("abort", abort, { once: true });
        });
    }

    private query(params: URLSearchParams) {
        const filter = params.get("filter");
        const search = params.get("q")?.toLowerCase() ?? "";
        let rows: readonly Order[] = filter
            ? this.rows.filter(compileFilter(JSON.parse(filter)))
            : this.rows;
        if (search)
            rows = rows.filter((r) =>
                SEARCHED.some((f) => text(r[f]).toLowerCase().includes(search)),
            );
        rows = sortRows(rows, params.get("sort"));
        const pageSize = Number(params.get("pageSize") ?? params.get("limit") ?? 100);
        const offset = params.has("page")
            ? Number(params.get("page")) * pageSize
            : Number(params.get("offset") ?? 0);
        const page = rows.slice(offset, offset + pageSize);
        if (this.withTotal) return { rows: page, rowCount: rows.length };
        return this.withEstimate
            ? { rows: page, estimatedRowCount: Math.round(rows.length / 1000) * 1000 }
            : { rows: page };
    }

    /** \`PATCH /api/orders\` with \`{ updates: [{ id, values }] }\`; dates come as ISO text. */
    private save({ updates }: { updates: { id: string; values: Partial<Order> }[] }) {
        for (const { id, values } of updates) {
            const index = this.rows.findIndex((r) => String(r.id) === id);
            if (index < 0) continue;
            const { created, ...rest } = values;
            const next = { ...this.rows[index], ...rest };
            if (created !== undefined) next.created = new Date(created);
            this.rows[index] = next;
        }
        return { saved: updates.length };
    }

    /** A push connection to this server, as a WebSocket would be (\`pushTransport\`). */
    pushTransport: GridPushTransport = (handlers) => {
        this.pushHandlers.add(handlers);
        queueMicrotask(() => handlers.open());
        return () => this.pushHandlers.delete(handlers);
    };

    /** Ms between pushed changes; 0 stops them. */
    setLive(ms: number) {
        this.liveMs = ms;
        clearInterval(this.liveTimer);
        if (ms > 0) this.liveTimer = setInterval(() => this.pushChange(), ms);
        this.changed();
    }

    /** Mostly a new amount and status, sometimes a new order or a cancelled one gone. */
    pushChange() {
        if (this.pushHandlers.size === 0) return;
        const roll = this.random();
        let change: unknown;
        if (roll < 0.8 || this.rows.length < 2) {
            const at = Math.floor(this.random() * Math.min(this.rows.length, 200));
            const order = this.rows[at];
            const values = {
                amount: Math.round(this.random() * 500_000) / 100,
                status: pick(this.random, STATUSES),
            };
            this.rows[at] = { ...order, ...values };
            change = { type: "update", id: String(order.id), values };
        } else if (roll < 0.9) {
            const order: Order = {
                id: this.nextId++,
                customer: \`\${pick(this.random, CUSTOMERS)} \${1 + Math.floor(this.random() * 40)}\`,
                country: pick(this.random, COUNTRIES),
                status: "New",
                amount: Math.round(this.random() * 500_000) / 100,
                created: new Date(START + 365 * 86_400_000),
            };
            this.rows.push(order);
            change = { type: "add", row: order };
        } else {
            const at = Math.floor(this.random() * Math.min(this.rows.length, 200));
            const [order] = this.rows.splice(at, 1);
            change = { type: "remove", id: String(order.id) };
        }
        const message = JSON.stringify({ seq: ++this.seq, changes: [change] });
        for (const handlers of this.pushHandlers) handlers.message(message);
        this.update({ pushed: this.stats.pushed + 1 });
    }

    private distinct(field: string, search: string) {
        const needle = search.toLowerCase();
        const values = new Set<string>();
        for (const row of this.rows) {
            const value = text(row[field as keyof Order]);
            if (!needle || value.toLowerCase().includes(needle)) values.add(value);
        }
        const sorted = [...values].sort();
        return { values: sorted.slice(0, FACET_LIMIT), truncated: sorted.length > FACET_LIMIT };
    }
}

const SEARCHED: (keyof Order)[] = ["id", "customer", "country", "status"];

const text = (v: unknown): string =>
    v == null ? "" : v instanceof Date ? v.toISOString() : String(v);

const asNumber = (v: unknown): number | null => {
    if (v instanceof Date) return v.getTime();
    if (typeof v === "number") return v;
    if (typeof v === "string" && v.trim() !== "") {
        const n = Number(v);
        if (!Number.isNaN(n)) return n;
    }
    return null;
};

const asTime = (v: unknown): number | null => {
    if (v instanceof Date) return v.getTime();
    if (typeof v === "number") return v;
    if (typeof v === "string") {
        const t = Date.parse(v);
        return Number.isNaN(t) ? null : t;
    }
    return null;
};

// Missing values sort first, as in the grid's filters.
function cmp(type: ServerFilterType, cell: unknown, operand: unknown): number {
    if (type === "string")
        return text(cell).toLowerCase().localeCompare(text(operand).toLowerCase());
    const read = type === "date" ? asTime : asNumber;
    const a = read(cell);
    const b = read(operand);
    if (b === null) return text(cell).toLowerCase().localeCompare(text(operand).toLowerCase());
    if (a === null) return -1;
    return a - b;
}

// A Date cell's checkbox key: the grid lists dates at whole seconds.
const keyOf = (v: unknown): string | null => {
    if (v == null || v === "null") return null;
    if (v instanceof Date)
        return new Date(v.getTime() - (((v.getTime() % 1000) + 1000) % 1000)).toISOString();
    return String(v);
};

type Test = (row: Order) => boolean;

/** The server's own reading of a wire-format filter, compiled once per request. */
export function compileFilter(filter: ServerFilter): Test {
    switch (filter.op) {
        case "and": {
            const tests = filter.filters.map(compileFilter);
            return (row) => tests.every((t) => t(row));
        }
        case "or": {
            const tests = filter.filters.map(compileFilter);
            return (row) => tests.some((t) => t(row));
        }
        case "custom":
            return () => true;
    }
    const field = filter.field as keyof Order;
    switch (filter.op) {
        case "in":
        case "notIn": {
            const values = new Set(filter.values);
            const keep = filter.op === "in";
            return (row) => values.has(keyOf(row[field])) === keep;
        }
        case "contains":
        case "notContains":
        case "startsWith":
        case "endsWith": {
            const needle = filter.value.toLowerCase();
            const op = filter.op;
            return (row) => {
                const hay = text(row[field]).toLowerCase();
                if (op === "contains") return hay.includes(needle);
                if (op === "notContains") return !hay.includes(needle);
                return op === "startsWith" ? hay.startsWith(needle) : hay.endsWith(needle);
            };
        }
        case "hasAny":
        case "hasAll":
        case "hasNone":
        case "isEmpty":
            return (row) => serverListMatch(filter, row[field]);
        case "between": {
            const { type, from, to } = filter;
            return (row) => cmp(type, row[field], from) >= 0 && cmp(type, row[field], to) <= 0;
        }
    }
    const { op, type, value } = filter;
    if (type === "string" && (op === "eq" || op === "neq")) {
        const needle = text(value).toLowerCase();
        return (row) => (text(row[field]).toLowerCase() === needle) === (op === "eq");
    }
    return (row) => {
        const c = cmp(type, row[field], value);
        switch (op) {
            case "eq":
                return c === 0;
            case "neq":
                return c !== 0;
            case "lt":
                return c < 0;
            case "lte":
                return c <= 0;
            case "gt":
                return c > 0;
            case "gte":
                return c >= 0;
        }
    };
}

function sortRows(rows: readonly Order[], sort: string | null): readonly Order[] {
    if (!sort) return rows;
    const keys = sort.split(",").map((part) => {
        const [field, direction] = part.split(":");
        return { field: field as keyof Order, dir: direction === "desc" ? -1 : 1 };
    });
    return rows.slice().sort((a, b) => {
        for (const { field, dir } of keys) {
            const x = a[field];
            const y = b[field];
            const c = typeof x === "string" ? x.localeCompare(y as string) : Number(x) - Number(y);
            if (c !== 0) return c * dir;
        }
        return a.id - b.id;
    });
}
`;export{e as default};