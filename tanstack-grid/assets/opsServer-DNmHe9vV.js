var e=`import type { FacetsPage, ServerFilter, ServerFilterType } from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";

export interface Instance {
    id: string;
    service: string;
    region: string;
    status: string;
    /** p95 latency in ms. */
    latency: number;
    /** Failed requests, 0 to 1. */
    errors: number;
    /** Requests a second. */
    requests: number;
    updated: Date;
}

export const SERVICES = ["API", "Auth", "Checkout", "Media", "Payments", "Search"];
export const REGIONS = ["eu-west", "eu-north", "us-east", "us-west", "ap-south"];
export const STATUSES = ["Healthy", "Degraded", "Down"];
export const INSTANCE_COUNT = 5000;

const START = Date.UTC(2027, 0, 12, 9, 0);

/** A healthy, degraded or down instance's numbers. */
const reading = (random: () => number, status: string) => ({
    latency: Math.round(
        status === "Healthy"
            ? 40 + random() * 120
            : status === "Degraded"
              ? 400 + random() * 900
              : 0,
    ),
    errors:
        status === "Healthy"
            ? Math.round(random() * 10) / 1000
            : status === "Degraded"
              ? Math.round(20 + random() * 80) / 1000
              : 1,
    requests: status === "Down" ? 0 : Math.round(50 + random() * 950),
});

const makeInstances = (): Instance[] => {
    const random = seededRandom(41);
    return Array.from({ length: INSTANCE_COUNT }, (_, i) => {
        const roll = random();
        const status = roll < 0.9 ? "Healthy" : roll < 0.97 ? "Degraded" : "Down";
        return {
            id: \`i-\${String(i + 1).padStart(4, "0")}\`,
            service: pick(random, SERVICES),
            region: pick(random, REGIONS),
            status,
            ...reading(random, status),
            updated: new Date(START - Math.floor(random() * 3600) * 1000),
        };
    });
};

export interface OpsStats {
    /** Row requests (GET /api/ops): pushed changes need none. */
    requests: number;
    pushed: number;
    /** Open event streams. */
    streams: number;
}

export interface FleetTotals {
    instances: number;
    healthy: number;
    degraded: number;
    down: number;
    /** Mean latency of instances up. */
    latency: number;
    errors: number;
    requests: number;
    updated: Date;
}

const encoder = new TextEncoder();

/**
 * A pretend operations backend behind a \`fetch\`-shaped function: \`GET /api/ops\` pages, sorts and
 * filters; \`GET /api/ops/stream\` is a Server-Sent Events stream of changes; \`POST
 * /api/ops/restart\` brings every down instance back.
 */
export class OpsServer {
    latencyMs = 150;
    liveMs = 0;
    private rows = makeInstances();
    private readonly random = seededRandom(43);
    private streams = new Set<ReadableStreamDefaultController<Uint8Array>>();
    private seq = 0;
    private timer: ReturnType<typeof setInterval> | undefined;
    private listeners = new Set<() => void>();
    private stats: OpsStats = { requests: 0, pushed: 0, streams: 0 };
    private totals = this.computeTotals();

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    };
    getStats = () => this.stats;
    getTotals = () => this.totals;

    private changed(stats?: Partial<OpsStats>, rows = false) {
        if (stats) this.stats = { ...this.stats, ...stats };
        if (rows) this.totals = this.computeTotals();
        for (const l of this.listeners) l();
    }

    private computeTotals(): FleetTotals {
        const t = { healthy: 0, degraded: 0, down: 0, latency: 0, errors: 0, requests: 0 };
        let updated = 0;
        for (const r of this.rows) {
            if (r.status === "Healthy") t.healthy++;
            else if (r.status === "Degraded") t.degraded++;
            else t.down++;
            t.latency += r.latency;
            t.errors += r.errors;
            t.requests += r.requests;
            updated = Math.max(updated, r.updated.getTime());
        }
        const up = this.rows.length - t.down;
        return {
            ...t,
            instances: this.rows.length,
            latency: up ? Math.round(t.latency / up) : 0,
            errors: t.errors / this.rows.length,
            updated: new Date(updated),
        };
    }

    /** Ms between pushed changes; 0 stops them. */
    setLive(ms: number) {
        this.liveMs = ms;
        clearInterval(this.timer);
        this.timer = ms > 0 ? setInterval(() => this.tick(), ms) : undefined;
        this.changed();
    }

    /** Ends every open stream, as a proxy restart would; clients reconnect and refetch. */
    dropStreams() {
        for (const stream of this.streams) stream.close();
        this.streams.clear();
        this.changed({ streams: 0 });
    }

    fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = new URL(String(input), "http://ops.local");
        const signal = init?.signal ?? undefined;
        if (url.pathname === "/api/ops/stream") return this.openStream(signal);
        await this.delay(signal);
        if (url.pathname === "/api/ops/restart" && init?.method === "POST")
            return json({ restarted: this.restart() });
        const facets = /^\\/api\\/ops\\/facets\\/(\\w+)$/.exec(url.pathname);
        if (facets) return json(this.distinct(facets[1] as keyof Instance));
        if (url.pathname !== "/api/ops") return json({ message: "Not found" }, 404);
        this.changed({ requests: this.stats.requests + 1 });
        return json(this.query(url.searchParams));
    };

    private delay(signal?: AbortSignal): Promise<void> {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, this.latencyMs);
            signal?.addEventListener(
                "abort",
                () => {
                    clearTimeout(timer);
                    reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
                },
                { once: true },
            );
        });
    }

    private openStream(signal?: AbortSignal): Response {
        let own: ReadableStreamDefaultController<Uint8Array> | undefined;
        const end = () => {
            if (!own || !this.streams.delete(own)) return;
            this.changed({ streams: this.streams.size });
        };
        const body = new ReadableStream<Uint8Array>({
            start: (controller) => {
                own = controller;
                this.streams.add(controller);
                this.changed({ streams: this.streams.size });
                // Tells the client how long to wait before it reconnects, as SSE servers do.
                controller.enqueue(encoder.encode("retry: 1000\\n\\n"));
            },
            cancel: end,
        });
        signal?.addEventListener("abort", end, { once: true });
        return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
    }

    /** One SSE event to every open stream. */
    private send(changes: unknown[]) {
        if (changes.length === 0) return;
        const data = JSON.stringify({ seq: ++this.seq, changes });
        const frame = encoder.encode(\`id: \${this.seq}\\nevent: change\\ndata: \${data}\\n\\n\`);
        for (const stream of this.streams) stream.enqueue(frame);
        this.changed({ pushed: this.stats.pushed + changes.length }, true);
    }

    /** Somewhere in the fleet an instance's numbers change, and now and then its status. */
    tick() {
        const at = Math.floor(this.random() * this.rows.length);
        const row = this.rows[at];
        const roll = this.random();
        const status =
            roll < 0.6 ? row.status : roll < 0.8 ? "Healthy" : roll < 0.95 ? "Degraded" : "Down";
        const values = {
            status,
            ...reading(this.random, status),
            updated: new Date(this.totals.updated.getTime() + 1000),
        };
        this.rows[at] = { ...row, ...values };
        this.send([{ type: "update", id: row.id, values }]);
    }

    private restart(): number {
        const changes: unknown[] = [];
        const updated = new Date(this.totals.updated.getTime() + 1000);
        this.rows = this.rows.map((row) => {
            if (row.status !== "Down") return row;
            const values = { status: "Healthy", ...reading(this.random, "Healthy"), updated };
            changes.push({ type: "update", id: row.id, values });
            return { ...row, ...values };
        });
        this.send(changes);
        return changes.length;
    }

    private query(params: URLSearchParams) {
        const filter = params.get("filter");
        const search = params.get("q")?.toLowerCase() ?? "";
        let rows: Instance[] = filter ? this.rows.filter(compile(JSON.parse(filter))) : this.rows;
        if (search)
            rows = rows.filter((r) =>
                [r.id, r.service, r.region, r.status].some((v) => v.toLowerCase().includes(search)),
            );
        const sort = params.get("sort");
        if (sort) rows = sortRows(rows, sort);
        const pageSize = Number(params.get("pageSize") ?? params.get("limit") ?? 100);
        const offset = params.has("page")
            ? Number(params.get("page")) * pageSize
            : Number(params.get("offset") ?? 0);
        return { rows: rows.slice(offset, offset + pageSize), rowCount: rows.length };
    }

    private distinct(field: keyof Instance): FacetsPage {
        const values = [...new Set(this.rows.map((r) => String(r[field])))].sort();
        return { values: values.slice(0, 100), truncated: values.length > 100 };
    }
}

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const sortRows = (rows: Instance[], sort: string): Instance[] => {
    const keys = sort.split(",").map((part) => {
        const [field, direction] = part.split(":");
        return { field: field as keyof Instance, dir: direction === "desc" ? -1 : 1 };
    });
    return rows.slice().sort((a, b) => {
        for (const { field, dir } of keys) {
            const x = a[field];
            const y = b[field];
            const c = typeof x === "string" ? x.localeCompare(y as string) : Number(x) - Number(y);
            if (c !== 0) return c * dir;
        }
        return a.id.localeCompare(b.id);
    });
};

const valueOf = (row: Instance, field: string): unknown => row[field as keyof Instance];
const asComparable = (type: ServerFilterType, v: unknown): number | string =>
    type === "string"
        ? String(v ?? "").toLowerCase()
        : v instanceof Date
          ? v.getTime()
          : type === "date"
            ? Date.parse(String(v))
            : Number(v);

/** The server's reading of the wire filter: lists, text and comparisons. */
const compile = (filter: ServerFilter): ((row: Instance) => boolean) => {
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
            return (row) => values.has(String(valueOf(row, filter.field))) === keep;
        }
        case "contains":
        case "notContains":
        case "startsWith":
        case "endsWith": {
            const { op, field } = filter;
            const needle = filter.value.toLowerCase();
            return (row) => {
                const hay = String(valueOf(row, field)).toLowerCase();
                if (op === "contains") return hay.includes(needle);
                if (op === "notContains") return !hay.includes(needle);
                return op === "startsWith" ? hay.startsWith(needle) : hay.endsWith(needle);
            };
        }
        case "between": {
            const { type, field } = filter;
            const from = asComparable(type, filter.from);
            const to = asComparable(type, filter.to);
            return (row) => {
                const v = asComparable(type, valueOf(row, field));
                return v >= from && v <= to;
            };
        }
        case "eq":
        case "neq":
        case "lt":
        case "lte":
        case "gt":
        case "gte": {
            const { op, type, field } = filter;
            const operand = asComparable(type, filter.value);
            return (row) => {
                const v = asComparable(type, valueOf(row, field));
                if (op === "eq") return v === operand;
                if (op === "neq") return v !== operand;
                if (op === "lt") return v < operand;
                if (op === "lte") return v <= operand;
                return op === "gt" ? v > operand : v >= operand;
            };
        }
        default:
            // List and custom rules: this backend has no list columns.
            return () => true;
    }
};
`;export{e as default};