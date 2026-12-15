var e=`import { createColumnarDataSource, createIdbDataSource, type DataSource } from "../../../index";
import {
    FULL_DAY_LINES,
    HOSTS,
    LEVELS,
    liveLogBase,
    type LogLine,
    MINUTE,
    MINUTES,
    savedLogBase,
    schedule,
    SERVICES,
} from "./logData";
import type { LogReply, LogRequest } from "./logWorker";

export type Store = "memory" | "saved";

/** What a store holds: the source, its line counts per minute, and minute 0. */
export interface LogStore {
    store: Store;
    source: DataSource<LogLine>;
    /** The id of the first tail line. */
    firstTailId: number;
    /** Adds tail lines; resolves to the lines held. */
    append: (lines: LogLine[]) => Promise<number>;
    messages: readonly string[];
    /** \`histogram[minute * 4 + level]\`, with room for a day of tail minutes after the first day. */
    histogram: Int32Array;
    base: number;
    lines: number;
}

// An hour of the 500 lines per second tail fits without a copy.
const TAIL_ROOM = 1_800_000;
const lineId = (line: LogLine) => String(line.id);

const runWorker = (
    request: LogRequest,
    onProgress: (done: number) => void,
    signal: AbortSignal,
): Promise<Extract<LogReply, { type: "done" }>> =>
    new Promise((resolve, reject) => {
        const worker = new Worker(new URL("./logWorker.ts", import.meta.url), { type: "module" });
        signal.addEventListener("abort", () => {
            worker.terminate();
            reject(signal.reason);
        });
        worker.onmessage = (e: MessageEvent<LogReply>) => {
            if (e.data.type === "progress") onProgress(e.data.done);
            else {
                worker.terminate();
                resolve(e.data);
            }
        };
        worker.onerror = (e) => {
            worker.terminate();
            reject(new Error(e.message || "Log generator failed"));
        };
        worker.postMessage(request);
    });

/** Two days of minutes: the first day's counts, then room for the tail's minutes. */
const withTailMinutes = (histogram: Int32Array): Int32Array => {
    const out = new Int32Array(MINUTES * 2 * LEVELS.length);
    out.set(histogram);
    return out;
};

/** Builds \`lines\` log lines in a worker and serves them from memory, ready for a live tail. */
export const loadMemoryStore = async (
    lines: number,
    onProgress: (done: number) => void,
    signal: AbortSignal,
): Promise<LogStore> => {
    const base = liveLogBase();
    const reply = await runWorker(
        { count: lines, room: TAIL_ROOM, starts: schedule(), base, statsOnly: false },
        onProgress,
        signal,
    );
    const c = reply.columns!;
    const tail = createColumnarDataSource<LogLine>({
        columns: {
            id: c.id,
            time: { kind: "timestamp", data: c.time },
            level: { kind: "strings", dict: LEVELS, indices: c.level },
            service: { kind: "strings", dict: SERVICES, indices: c.service },
            host: { kind: "strings", dict: HOSTS, indices: c.host },
            trace: c.trace,
            message: { kind: "strings", dict: reply.messages, indices: c.message },
        },
        rowCount: lines,
        getRowId: lineId,
    });
    return {
        store: "memory",
        source: tail,
        firstTailId: lines,
        append: async (added) => {
            await tail.appendRows(added);
            return tail.rowCount;
        },
        messages: reply.messages,
        histogram: withTailMinutes(reply.histogram),
        base,
        lines,
    };
};

const SAVED_DB = "tg-demo-logs";
const SAVED_CHUNK = 50_000;

/** Drops saved logs of other days and sizes. */
const evictOldDays = async (keep: string) => {
    const databases = (await globalThis.indexedDB?.databases?.()) ?? [];
    for (const { name } of databases) {
        if (name?.startsWith(SAVED_DB) && name !== keep) indexedDB.deleteDatabase(name);
    }
};

/** Yesterday's lines in IndexedDB: stored once per day, read back on later visits. */
export const loadSavedStore = async (
    lines: number,
    onProgress: (done: number) => void,
    signal: AbortSignal,
): Promise<LogStore> => {
    const base = savedLogBase();
    const day = new Date(base).toISOString().slice(0, 10);
    const databaseName = \`\${SAVED_DB}-\${day}-\${lines}\`;
    void evictOldDays(databaseName).catch(() => {});
    const reply = await runWorker(
        { count: lines, room: 0, starts: schedule(), base, statsOnly: true },
        onProgress,
        signal,
    );
    const source = createIdbDataSource<LogLine>({
        rowCount: lines,
        databaseName,
        storeName: "logs",
        version: "v1",
        getRowId: lineId,
        workerCount: Math.min(4, Math.max(1, (navigator.hardwareConcurrency ?? 2) >> 1)),
        ingestBatchSize: 50_000,
        workerFactory: () =>
            new Worker(new URL("./logIdbWorker.ts", import.meta.url), { type: "module" }),
        schemaHint: [
            { id: "id", kind: "int32" },
            { id: "time", kind: "timestamp" },
            { id: "trace", kind: "int32" },
        ],
        internHints: [
            { id: "level", dict: LEVELS },
            { id: "service", dict: SERVICES },
            { id: "host", dict: HOSTS },
        ],
        skipThickStore: true,
    });
    const histogram = withTailMinutes(reply.histogram);
    const all = { sorting: [], columnFilters: [] };
    const countMinutes = (rows: readonly LogLine[]) => {
        for (const line of rows) {
            const minute = Math.floor((+line.time - base) / MINUTE);
            if (minute >= 0 && minute < MINUTES * 2)
                histogram[minute * LEVELS.length + LEVELS.indexOf(line.level)]++;
        }
    };
    let tailed = 0;
    let earlierCounted = false;
    return {
        store: "saved",
        source,
        // Tail lines stay saved, so ids follow the clock (a line per 2 ms) and never repeat a visit's.
        firstTailId: lines + Math.ceil((Date.now() - base) / 2),
        append: async (added) => {
            await source.insertRows!(added);
            tailed += added.length;
            const { rowCount } = await source.fetch({
                ...all,
                pagination: { pageIndex: 0, pageSize: 1 },
            });
            // Once every row is in, lines tailed on earlier visits join the bar.
            const earlier = rowCount - tailed - lines;
            if (!earlierCounted && earlier >= 0) {
                earlierCounted = true;
                for (let from = lines; from < lines + earlier; from += SAVED_CHUNK) {
                    const to = Math.min(lines + earlier, from + SAVED_CHUNK);
                    countMinutes((await source.fetchRowRange!(from, to, all)).rows);
                }
            }
            return rowCount;
        },
        messages: reply.messages,
        histogram,
        base,
        lines,
    };
};

export { FULL_DAY_LINES };
`;export{e as default};