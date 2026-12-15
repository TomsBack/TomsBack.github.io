var e=`// Builds the orders as columns in this worker, newest first. On a cross-origin isolated page it
// writes shared memory: the first rows go out at once and the rest stream in behind them while
// the grid already shows them. Else it hands over the whole build once done.
import {
    COUNTRIES,
    CUSTOMER_COUNT,
    customer,
    hash01,
    product,
    PRODUCT_COUNT,
    REGIONS,
    SEGMENTS,
} from "../../../data/entities";
import {
    CHANNELS,
    DAY,
    FIRST_DAY,
    generatedLines,
    lineAmount,
    MONTHS,
    PRIORITIES,
    PROMISED_DAYS,
    REPS,
    STATUSES,
    TODAY,
    WAREHOUSE_NAMES,
    type OrderStatus,
} from "./orderModel";

export type GenerateRequest =
    | {
          type: "start";
          rows: number;
          /** Extra room past \`rows\` for orders entered later. */
          room: number;
      }
    /** The page holds the first rows: write the rest. */
    | { type: "continue" };

export type GenerateMessage =
    /** Columns with room for every order; the first \`rowCount\` rows are written. */
    | { type: "first"; columns: GeneratedColumns; rowCount: number; ms: number }
    /** Rows up to \`to\` are written; \`names\` joined the customer dict for them. */
    | { type: "rows"; to: number; names: string[] }
    | { type: "done"; ms: number };

type Strings = { kind: "strings"; dict: string[]; indices: Uint8Array | Uint16Array };

export interface GeneratedColumns {
    id: Int32Array;
    orderDate: { kind: "timestamp"; data: Float64Array };
    month: Strings;
    customerId: Int32Array;
    customer: Strings;
    segment: Strings;
    country: Strings;
    region: Strings;
    channel: Strings;
    status: Strings;
    priority: Strings;
    warehouse: Strings;
    rep: Strings;
    lines: Int32Array;
    units: Int32Array;
    total: Float64Array;
    shipDate: { kind: "timestamp"; data: Float64Array };
    paid: { kind: "boolean"; data: Uint8Array };
}

const shared = typeof SharedArrayBuffer !== "undefined" && globalThis.crossOriginIsolated;
const buffer = (bytes: number) => (shared ? new SharedArrayBuffer(bytes) : new ArrayBuffer(bytes));
const u8 = (n: number) => new Uint8Array(buffer(n));
const u16 = (n: number) => new Uint16Array(buffer(n * 2));
const i32 = (n: number) => new Int32Array(buffer(n * 4));
const f64 = (n: number) => new Float64Array(buffer(n * 8));

/** Picks from cumulative weights: the first index whose bound passes \`h\`. */
const pickWeighted = (bounds: readonly number[], h: number): number => {
    for (let i = 0; i < bounds.length; i++) if (h < bounds[i]) return i;
    return bounds.length - 1;
};
const cumulative = (weights: readonly number[]) => {
    let sum = 0;
    return weights.map((w) => (sum += w));
};

const SEGMENT_CHANNELS = [
    // Web, Phone, Store, Partner, Marketplace
    cumulative([0.55, 0.05, 0.2, 0, 0.2]),
    cumulative([0.4, 0.3, 0.15, 0.15, 0]),
    cumulative([0.25, 0.35, 0, 0.4, 0]),
    cumulative([0.2, 0.5, 0, 0.3, 0]),
];
const SEGMENT_PRIORITIES = [
    cumulative([0.78, 0.18, 0.04]),
    cumulative([0.72, 0.22, 0.06]),
    cumulative([0.55, 0.33, 0.12]),
    cumulative([0.8, 0.17, 0.03]),
];
const S = (s: OrderStatus) => STATUSES.indexOf(s);
// Status odds by the order's age: old orders are done, this week's are still moving.
const AGE_STATUSES: readonly { maxAge: number; statuses: number[]; bounds: number[] }[] = [
    {
        maxAge: 2,
        statuses: [S("Draft"), S("Confirmed"), S("Picking"), S("On hold"), S("Cancelled")],
        bounds: cumulative([0.2, 0.45, 0.25, 0.07, 0.03]),
    },
    {
        maxAge: 7,
        statuses: [
            S("Confirmed"),
            S("Picking"),
            S("Shipped"),
            S("Delivered"),
            S("On hold"),
            S("Cancelled"),
        ],
        bounds: cumulative([0.15, 0.25, 0.45, 0.05, 0.05, 0.05]),
    },
    {
        maxAge: 21,
        statuses: [S("Shipped"), S("Delivered"), S("On hold"), S("Cancelled"), S("Returned")],
        bounds: cumulative([0.35, 0.55, 0.03, 0.05, 0.02]),
    },
    {
        maxAge: Infinity,
        statuses: [S("Delivered"), S("Cancelled"), S("Returned")],
        bounds: cumulative([0.91, 0.05, 0.04]),
    },
];
const SHIPPED = new Set([S("Shipped"), S("Delivered"), S("Returned")]);
const PAID_ODDS: Record<number, number> = {
    [S("Draft")]: 0.1,
    [S("Confirmed")]: 0.5,
    [S("Picking")]: 0.55,
    [S("Shipped")]: 0.9,
    [S("Delivered")]: 0.97,
    [S("On hold")]: 0.1,
    [S("Cancelled")]: 0,
    [S("Returned")]: 0.95,
};
const PROMISED = PRIORITIES.map((p) => PROMISED_DAYS[p]);

/**
 * Customers' name, segment, country and region as codes, read on first use: the first orders go
 * out before a pass over every customer could finish. New names wait in \`added\` for the page.
 */
function customerCodes() {
    const names = new Map<string, number>();
    const nameDict: string[] = [];
    const name = new Uint16Array(CUSTOMER_COUNT);
    const segment = new Uint8Array(CUSTOMER_COUNT);
    const country = new Uint8Array(CUSTOMER_COUNT);
    const region = new Uint8Array(CUSTOMER_COUNT);
    let added: string[] = [];
    const read = (id: number) => {
        if (name[id] !== 0) return;
        const c = customer(id);
        let code = names.get(c.name);
        if (code === undefined) {
            nameDict.push(c.name);
            added.push(c.name);
            code = nameDict.length;
            names.set(c.name, code);
        }
        name[id] = code;
        segment[id] = SEGMENTS.indexOf(c.segment) + 1;
        country[id] = COUNTRIES.indexOf(c.country) + 1;
        region[id] = REGIONS.indexOf(c.region) + 1;
    };
    const takeAdded = () => {
        const out = added;
        added = [];
        return out;
    };
    return { nameDict, name, segment, country, region, read, takeAdded };
}

/** Rows the page gets first: a screen or two of the newest orders, in well under a second. */
const FIRST_ROWS = 10_000;
/** Rows per streamed step after the first. */
const STEP_ROWS = 400_000;

/** Writes the orders newest first: row \`p\` holds order \`rows - p\`. */
function builder(rows: number, room: number) {
    const n = rows + room;
    // Read on first use, like customers: the first rows need only a few products.
    const prices = new Float64Array(PRODUCT_COUNT).fill(NaN);
    const priceOf = (p: number) => {
        const known = prices[p];
        return known === known ? known : (prices[p] = product(p).price);
    };
    const people = customerCodes();
    const strings = (dict: readonly string[], indices: Uint8Array | Uint16Array): Strings => ({
        kind: "strings",
        dict: dict as string[],
        indices,
    });
    const cols: GeneratedColumns = {
        id: i32(n),
        orderDate: { kind: "timestamp", data: f64(n) },
        month: strings(MONTHS, u8(n)),
        customerId: i32(n),
        customer: strings(people.nameDict, u16(n)),
        segment: strings(SEGMENTS, u8(n)),
        country: strings(COUNTRIES, u8(n)),
        region: strings(REGIONS, u8(n)),
        channel: strings(CHANNELS, u8(n)),
        status: strings(STATUSES, u8(n)),
        priority: strings(PRIORITIES, u8(n)),
        warehouse: strings(WAREHOUSE_NAMES, u8(n)),
        rep: strings(REPS, u8(n)),
        lines: i32(n),
        units: i32(n),
        total: f64(n),
        shipDate: { kind: "timestamp", data: f64(n) },
        paid: { kind: "boolean", data: u8(n) },
    };
    const span = TODAY + DAY - FIRST_DAY;
    const firstYear = new Date(FIRST_DAY).getUTCFullYear();

    const write = (from: number, to: number) => {
        for (let p = from; p < to; p++) {
            const i = rows - 1 - p;
            const id = i + 1;
            // More orders every year: the day grows with the square root of the position.
            const day = Math.floor((span * Math.sqrt((i + 0.5) / rows)) / DAY);
            const ordered =
                FIRST_DAY + day * DAY + Math.floor(hash01(51, id, 2) * 14 + 7) * 3_600_000;
            const at = new Date(ordered);
            const monthIndex = (at.getUTCFullYear() - firstYear) * 12 + at.getUTCMonth();
            const customerId = Math.floor(hash01(51, id, 1) ** 2 * CUSTOMER_COUNT);
            people.read(customerId);
            const seg = people.segment[customerId] - 1;
            const reg = people.region[customerId] - 1;
            const age = (TODAY - ordered) / DAY;
            const band = AGE_STATUSES.find((b) => age <= b.maxAge)!;
            const status = band.statuses[pickWeighted(band.bounds, hash01(51, id, 3))];
            const priority = pickWeighted(SEGMENT_PRIORITIES[seg], hash01(51, id, 4));
            const lines = generatedLines(id, SEGMENTS[seg], priceOf);
            let units = 0;
            let total = 0;
            for (const line of lines) {
                units += line.quantity;
                total += lineAmount(line);
            }

            cols.id[p] = id;
            cols.orderDate.data[p] = ordered;
            cols.month.indices[p] = monthIndex + 1;
            cols.customerId[p] = customerId;
            cols.customer.indices[p] = people.name[customerId];
            cols.segment.indices[p] = seg + 1;
            cols.country.indices[p] = people.country[customerId];
            cols.region.indices[p] = reg + 1;
            cols.channel.indices[p] = pickWeighted(SEGMENT_CHANNELS[seg], hash01(51, id, 5)) + 1;
            cols.status.indices[p] = status + 1;
            cols.priority.indices[p] = priority + 1;
            cols.warehouse.indices[p] = reg * 4 + Math.floor(hash01(51, id, 7) * 4) + 1;
            cols.rep.indices[p] = Math.floor(hash01(52, customerId, 1) * REPS.length) + 1;
            cols.lines[p] = lines.length;
            cols.units[p] = units;
            cols.total[p] = Math.round(total * 100) / 100;
            if (SHIPPED.has(status)) {
                const days = Math.floor(hash01(51, id, 6) ** 2.5 * (PROMISED[priority] + 6));
                cols.shipDate.data[p] = Math.min(TODAY, ordered + days * DAY + 3 * 3_600_000);
            } else cols.shipDate.data[p] = NaN;
            cols.paid.data[p] = hash01(51, id, 8) < PAID_ODDS[status] ? 2 : 1;
        }
    };
    return { cols, write, takeNames: people.takeAdded, snapshotNames: () => [...people.nameDict] };
}

const scope = self as unknown as {
    onmessage: ((e: MessageEvent<GenerateRequest>) => void) | null;
    postMessage(message: GenerateMessage, transfer?: Transferable[]): void;
};

let started = 0;
let rest: (() => void) | null = null;

scope.onmessage = (e) => {
    const request = e.data;
    if (request.type === "continue") {
        rest?.();
        rest = null;
        return;
    }
    started = performance.now();
    const { rows, room } = request;
    const build = builder(rows, room);
    const first = shared ? Math.min(rows, FIRST_ROWS) : rows;
    build.write(0, first);
    build.takeNames();
    const columns = {
        ...build.cols,
        customer: { ...build.cols.customer, dict: build.snapshotNames() },
    };
    const ms = performance.now() - started;
    if (!shared) {
        const buffers = Object.values(columns).map(
            (c: {
                buffer?: ArrayBufferLike;
                data?: { buffer: ArrayBufferLike };
                indices?: { buffer: ArrayBufferLike };
            }) => (c.buffer ?? c.data?.buffer ?? c.indices?.buffer) as ArrayBuffer,
        );
        scope.postMessage({ type: "first", columns, rowCount: rows, ms }, buffers);
        scope.postMessage({ type: "done", ms });
        return;
    }
    scope.postMessage({ type: "first", columns, rowCount: first, ms });
    rest = () => {
        for (let from = first; from < rows; from += STEP_ROWS) {
            const to = Math.min(rows, from + STEP_ROWS);
            build.write(from, to);
            scope.postMessage({ type: "rows", to, names: build.takeNames() });
        }
        scope.postMessage({ type: "done", ms: performance.now() - started });
    };
};
`;export{e as default};