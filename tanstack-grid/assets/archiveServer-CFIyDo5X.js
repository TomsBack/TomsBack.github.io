var e=`import type { CursorResult, ServerCursorRequest } from "../../../index";

export type Level = "debug" | "info" | "warn" | "error";
export interface ArchiveEvent {
    id: number;
    time: Date;
    level: Level;
    source: string;
    message: string;
}
/** Which levels the archive answers with. */
export type LevelFilter = "all" | "warn" | "error";

const TOTAL = 5_000_000;
// About two years of events, the newest a minute ago.
const STEP_MS = 12_600;
const SOURCES = ["api", "auth", "billing", "cache", "db", "mail", "search", "worker"];
const MESSAGES = [
    "Request served",
    "Session started",
    "Session ended",
    "Cache miss, loaded from disk",
    "Payment captured",
    "Slow query took over a second",
    "Disk usage above 80 percent",
    "Retrying after a timeout",
    "Mail queued for delivery",
    "Index rebuilt",
    "Connection reset by peer",
    "Job failed and will retry",
];
const LEVEL_OF: Level[] = [
    "info",
    "info",
    "debug",
    "info",
    "info",
    "warn",
    "warn",
    "warn",
    "info",
    "debug",
    "error",
    "error",
];
const RANK: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const MIN_RANK: Record<LevelFilter, number> = { all: 0, warn: 2, error: 3 };

const hash = (i: number) => {
    let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
};

/** A pretend keyset backend: cursors are positions, answers come 80 to 300 ms later. */
export class ArchiveServer {
    total = TOTAL;
    // e2e: \`?latency=0\` answers at once.
    readonly fast = new URLSearchParams(globalThis.location?.search ?? "").get("latency") === "0";
    /** Rows sent so far: what scrolling has read. */
    sent = 0;
    readonly start = Date.now() - 60_000 - (TOTAL - 1) * STEP_MS;
    private readonly added: number[] = [];

    timeAt(i: number): number {
        return i < TOTAL ? this.start + i * STEP_MS + (hash(i) % 9000) : this.added[i - TOTAL];
    }
    event(i: number): ArchiveEvent {
        const h = hash(i);
        const m = h % MESSAGES.length;
        return {
            id: i,
            time: new Date(this.timeAt(i)),
            level: LEVEL_OF[m],
            source: SOURCES[(h >>> 8) % SOURCES.length],
            message: MESSAGES[m],
        };
    }
    /** Live tail: a few events that happened just now. */
    append(count: number): void {
        for (let k = 0; k < count; k++) this.added.push(Date.now());
        this.total += count;
    }

    private matcher(level: LevelFilter, search: string): (i: number) => boolean {
        const min = MIN_RANK[level];
        const q = search.trim().toLowerCase();
        const okMessage = MESSAGES.map(
            (text, m) => RANK[LEVEL_OF[m]] >= min && (!q || text.toLowerCase().includes(q)),
        );
        const okSource = SOURCES.map((s) => s.includes(q));
        return (i) => {
            const h = hash(i);
            const m = h % MESSAGES.length;
            if (RANK[LEVEL_OF[m]] < min) return false;
            return okMessage[m] || (!!q && okSource[(h >>> 8) % SOURCES.length]);
        };
    }

    /** The first event at or after \`time\` that the filters keep, or the last one. */
    firstFrom(time: number, level: LevelFilter, search: string): number | null {
        const ok = this.matcher(level, search);
        let i = Math.max(0, Math.min(this.total - 1, Math.ceil((time - this.start) / STEP_MS) - 1));
        while (i < this.total && this.timeAt(i) < time) i++;
        for (let j = i; j < this.total; j++) if (ok(j)) return j;
        for (let j = i - 1; j >= 0; j--) if (ok(j)) return j;
        return null;
    }

    async rowsAt(
        req: ServerCursorRequest,
        level: LevelFilter,
        signal: AbortSignal,
    ): Promise<CursorResult<ArchiveEvent>> {
        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, this.fast ? 0 : 80 + Math.random() * 220);
            signal.addEventListener("abort", () => {
                clearTimeout(timer);
                reject(signal.reason);
            });
        });
        const ok = this.matcher(level, req.query.quickFilter ?? "");
        const n = this.total;
        const forward = (from: number, limit: number) => {
            const out: number[] = [];
            let i = from;
            for (; i < n && out.length < limit; i++) if (ok(i)) out.push(i);
            return { out, next: i };
        };
        const backward = (to: number, limit: number) => {
            const out: number[] = [];
            let i = to - 1;
            for (; i >= 0 && out.length < limit; i--) if (ok(i)) out.push(i);
            return { out: out.reverse(), prev: i + 1 };
        };
        let ids: number[];
        let from: number;
        let to: number;
        if (req.direction === "after") {
            const { out, next } = forward(req.cursor === null ? 0 : Number(req.cursor), req.limit);
            ids = out;
            from = out[0] ?? next;
            to = next;
        } else if (req.direction === "before") {
            const { out, prev } = backward(req.cursor === null ? n : Number(req.cursor), req.limit);
            ids = out;
            from = prev;
            to = out.length ? out[out.length - 1] + 1 : prev;
        } else {
            const at = Math.max(0, Math.min(n, Number(req.rowId)));
            const ahead = forward(at, Math.ceil(req.limit / 2));
            const behind = backward(at, req.limit - ahead.out.length);
            ids = [...behind.out, ...ahead.out];
            from = behind.prev;
            to = ahead.next;
        }
        this.sent += ids.length;
        return {
            rows: ids.map((i) => this.event(i)),
            before: from > 0 && ids.length ? String(ids[0]) : null,
            after: to < n && ids.length ? String(to) : null,
        };
    }
}
`;export{e as default};