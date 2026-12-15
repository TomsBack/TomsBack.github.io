var e=`// Log lines as a pure function of their index: the generator worker, the IndexedDB workers and
// the live tail all build the same line i. No React, MUI or grid imports: workers load this.

export const LEVELS = ["error", "warn", "info", "debug"] as const;
export type Level = (typeof LEVELS)[number];

export const SERVICES = [
    "gateway",
    "auth",
    "orders",
    "payments",
    "catalog",
    "search",
    "inventory",
    "shipping",
    "notify",
    "users",
    "billing",
    "scheduler",
] as const;

const HOSTS_PER_SERVICE = 4;
export const HOSTS: string[] = SERVICES.flatMap((s, si) =>
    Array.from(
        { length: HOSTS_PER_SERVICE },
        (_, k) => \`\${s}-\${((si * 7919 + k * 104_729) >>> 0).toString(16).slice(-4)}-\${k + 1}\`,
    ),
);

export const MINUTES = 24 * 60;
const MINUTE_MS = 60_000;

/** One log line as the grid shows it. */
export interface LogLine {
    /** Line number: the line's place in time order, from 0. */
    id: number;
    time: Date;
    level: Level;
    service: string;
    host: string;
    /** Trace number; \`traceHex\` shows it. Lines of one request share it. */
    trace: number;
    message: string;
}

/** Murmur3's finalizer over \`i\` and a salt: a well-mixed 32-bit hash. */
export const hash32 = (i: number, salt: number): number => {
    let h = Math.imul(i ^ salt, 0x9e3779b1) ^ (i >>> 16);
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
};

/** Lines of one request share a trace: 5 in a row. */
export const traceOf = (line: number): number => Math.floor(line / 5);

/** The 16-digit hex id a trace shows as; one per trace number. */
export const traceHex = (trace: number): string =>
    hash32(trace, 0x51ed270b).toString(16).padStart(8, "0") +
    hash32(trace, 0x2545f491).toString(16).padStart(8, "0");

// Minutes with an incident: errors and warnings rise, and so does traffic.
const INCIDENTS: ReadonlyArray<[number, number]> = [
    [312, 338],
    [841, 853],
    [1214, 1246],
];
const incidentAt = (minute: number): boolean =>
    INCIDENTS.some(([from, to]) => minute >= from && minute < to);

/** Lines per minute over a day, summing to \`total\`: quiet at night, busy at noon, spikes. */
export const minuteCounts = (total: number): Int32Array => {
    const weights = new Float64Array(MINUTES);
    let sum = 0;
    for (let m = 0; m < MINUTES; m++) {
        const day = 0.5 - 0.5 * Math.cos(((m - 120) / MINUTES) * 2 * Math.PI);
        const noise = 0.85 + (hash32(m, 0x1234) / 0xffffffff) * 0.3;
        const w = (0.25 + 0.75 * day) * noise * (incidentAt(m) ? 1.7 : 1);
        weights[m] = w;
        sum += w;
    }
    const counts = new Int32Array(MINUTES);
    let given = 0;
    for (let m = 0; m < MINUTES; m++) {
        counts[m] = Math.floor((weights[m] / sum) * total);
        given += counts[m];
    }
    for (let m = 0; given < total; m = (m + 1) % MINUTES, given++) counts[m]++;
    return counts;
};

/** \`starts[m]\` is the first line of minute m; \`starts[MINUTES]\` is the line count. */
export const minuteStarts = (counts: Int32Array): Int32Array => {
    const starts = new Int32Array(counts.length + 1);
    for (let m = 0; m < counts.length; m++) starts[m + 1] = starts[m] + counts[m];
    return starts;
};

/** The level index of line i in a minute, by its hash. */
export const levelOf = (i: number, incident: boolean): number => {
    const r = (hash32(i, 0x7f4a7c15) & 0xffff) / 0x10000;
    if (incident) return r < 0.18 ? 0 : r < 0.4 ? 1 : r < 0.8 ? 2 : 3;
    return r < 0.015 ? 0 : r < 0.075 ? 1 : r < 0.625 ? 2 : 3;
};

export const serviceOf = (i: number): number => hash32(i, 0x3c6ef372) % SERVICES.length;

export const hostOf = (i: number, service: number): number =>
    service * HOSTS_PER_SERVICE + (hash32(i, 0xa54ff53a) % HOSTS_PER_SERVICE);

const RESOURCES = ["orders", "carts", "items", "users", "sessions", "invoices", "routes"];
const DEPENDENCIES = ["postgres", "redis", "kafka", "s3", "smtp", "card-api"];
const LATENCIES = [3, 7, 12, 18, 26, 41, 66, 120, 250, 480, 910, 1600, 3200];
const IDS = Array.from({ length: 12 }, (_, k) => 1000 + k * 37);

type Template = (res: string, id: number, ms: number, dep: string) => string;

const TEMPLATES: Record<Level, Template[]> = {
    error: [
        (r, id, ms) => \`GET /api/\${r}/\${id} 500 \${ms} ms\`,
        (_r, _id, ms, d) => \`Timeout calling \${d} after \${ms} ms\`,
        (_r, _id, _ms, d) => \`Connection refused: \${d}\`,
        (r, id) => \`Unhandled exception in \${r} handler (request \${id})\`,
    ],
    warn: [
        (r, _id, ms) => \`Slow query on \${r}: \${ms} ms\`,
        (_r, id, _ms, d) => \`Retrying \${d} call, attempt \${(id % 4) + 2}\`,
        (_r, id) => \`Rate limit near for client \${id}\`,
        (r, id) => \`Deprecated field in \${r} request \${id}\`,
    ],
    info: [
        (r, id, ms) => \`GET /api/\${r}/\${id} 200 \${ms} ms\`,
        (r, _id, ms) => \`POST /api/\${r} 201 \${ms} ms\`,
        (r, id) => \`\${r} \${id} updated\`,
        (r, id, ms) => \`Job \${r}-sync-\${id} done in \${ms} ms\`,
    ],
    debug: [
        (r, id, ms) => \`Query \${r} took \${ms} ms, \${id % 97} rows\`,
        (_r, id, _ms, d) => \`Pool \${d}: \${id % 50} idle\`,
        (r, id) => \`Cache hit \${r}:\${id}\`,
        (r) => \`Span \${r}.fetch started\`,
    ],
};

/** Every message text, and where each service and level's own run of them starts. */
export interface MessageTable {
    dict: string[];
    /** \`[start, count]\` per service, then level: \`runs[service * 4 + level]\`. */
    runs: Array<[number, number]>;
}

export const buildMessages = (): MessageTable => {
    const dict: string[] = [];
    const runs: Array<[number, number]> = [];
    for (let s = 0; s < SERVICES.length; s++) {
        for (const level of LEVELS) {
            const start = dict.length;
            const resources = RESOURCES.filter((_, k) => (k + s) % 3 !== 0);
            for (const template of TEMPLATES[level])
                for (const res of resources)
                    for (const id of IDS)
                        for (const ms of LATENCIES.filter((_, k) => (k + id) % 3 === 0))
                            dict.push(template(res, id, ms, DEPENDENCIES[(id + s) % 6]));
            runs.push([start, dict.length - start]);
        }
    }
    return { dict, runs };
};

export const messageOf = (table: MessageTable, i: number, service: number, level: number) => {
    const [start, count] = table.runs[service * LEVELS.length + level];
    return start + (hash32(i, 0x1f83d9ab) % count);
};

/** The time line \`i\` of minute \`m\` has: spread evenly through its minute. */
export const timeOf = (base: number, starts: Int32Array, m: number, i: number): number =>
    base + m * MINUTE_MS + Math.floor(((i - starts[m]) * MINUTE_MS) / (starts[m + 1] - starts[m]));

/** The line a live tail adds: its own hash, no incident, stamped with the time it arrives. */
export const tailLine = (table: MessageTable, i: number, time: number): LogLine => {
    const level = levelOf(i, false);
    const service = serviceOf(i);
    return {
        id: i,
        time: new Date(time),
        level: LEVELS[level],
        service: SERVICES[service],
        host: HOSTS[hostOf(i, service)],
        trace: traceOf(i),
        message: table.dict[messageOf(table, i, service, level)],
    };
};

/** The minute each line belongs to, walking forward from \`m\`; for sequential fills. */
export const minuteOfLine = (starts: Int32Array, i: number, m = 0): number => {
    while (m < MINUTES - 1 && starts[m + 1] <= i) m++;
    return m;
};

export const isIncident = incidentAt;

/** Lines of a full day. A smaller count keeps the first lines of the same schedule. */
export const FULL_DAY_LINES = 10_000_000;
const DAY_MS = MINUTES * MINUTE_MS;

/** \`starts[m]\` of the full day's schedule. */
export const schedule = (): Int32Array => minuteStarts(minuteCounts(FULL_DAY_LINES));

/** Minute 0 of the logs saved in IndexedDB: yesterday 00:00 UTC, so a new day stores anew. */
export const savedLogBase = (now = Date.now()): number =>
    Math.floor(now / DAY_MS) * DAY_MS - DAY_MS;

/** Minute 0 of logs held in memory: the day that ends at this minute. */
export const liveLogBase = (now = Date.now()): number =>
    Math.floor(now / MINUTE_MS) * MINUTE_MS - DAY_MS;

export const MINUTE = MINUTE_MS;

/** Fields a line's JSON shows beyond its columns, from its hash. */
export const lineDetails = (line: LogLine) => {
    const h = hash32(line.id, 0x6a09e667);
    const status =
        line.level === "error"
            ? [500, 502, 503, 504][h % 4]
            : line.level === "warn"
              ? [200, 429, 409][h % 3]
              : [200, 201, 204, 304][h % 4];
    return {
        "@timestamp": line.time.toISOString(),
        level: line.level,
        service: line.service,
        host: line.host,
        trace_id: traceHex(line.trace),
        span_id: hash32(line.id, 0xbb67ae85).toString(16).padStart(8, "0"),
        message: line.message,
        http: { status, method: h % 3 === 0 ? "POST" : "GET" },
        user: { id: \`u-\${(h >>> 8) % 50_000}\` },
        region: ["eu-west", "eu-central", "us-east", "ap-south"][(h >>> 4) % 4],
        version: \`2.\${(h >>> 12) % 9}.\${(h >>> 16) % 20}\`,
        duration_ms: LATENCIES[(h >>> 20) % LATENCIES.length],
    };
};
`;export{e as default};