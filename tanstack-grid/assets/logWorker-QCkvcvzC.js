var e=`// Builds the log columns off the main thread: typed arrays (shared memory when the page allows),
// the message dict, and line counts per minute and level for the time bar.
import {
    buildMessages,
    hostOf,
    isIncident,
    LEVELS,
    levelOf,
    messageOf,
    MINUTES,
    minuteOfLine,
    serviceOf,
    timeOf,
    traceOf,
} from "./logData";

export interface LogRequest {
    /** Lines to build; they follow the schedule of \`schedule\`. */
    count: number;
    /** Rows of room the arrays get past \`count\`, for the live tail. */
    room: number;
    /** \`starts[m]\`: the first line of minute m in the full schedule. */
    starts: Int32Array;
    /** Ms of minute 0. */
    base: number;
    /** Counts only: no columns (the IndexedDB store holds them). */
    statsOnly: boolean;
}

export interface LogColumns {
    id: Int32Array;
    time: Float64Array;
    level: Uint8Array;
    service: Uint8Array;
    host: Uint8Array;
    trace: Int32Array;
    message: Uint16Array;
}

export type LogReply =
    | { type: "progress"; done: number }
    | {
          type: "done";
          columns: LogColumns | null;
          messages: string[];
          /** Lines per minute and level: \`histogram[minute * 4 + level]\`. */
          histogram: Int32Array;
      };

interface Scope {
    onmessage: ((e: MessageEvent<LogRequest>) => void) | null;
    postMessage(msg: LogReply, transfer?: Transferable[]): void;
    crossOriginIsolated?: boolean;
}

const scope = self as unknown as Scope;

type Ctor<A> = { new (b: ArrayBufferLike): A; BYTES_PER_ELEMENT: number };
const make = <A>(Ctor: Ctor<A>, n: number, shared: boolean): A =>
    new Ctor(
        shared
            ? new SharedArrayBuffer(n * Ctor.BYTES_PER_ELEMENT)
            : new ArrayBuffer(n * Ctor.BYTES_PER_ELEMENT),
    );

const PROGRESS_EVERY = 1 << 20;

scope.onmessage = (e) => {
    const { count, room, starts, base, statsOnly } = e.data;
    const shared = typeof SharedArrayBuffer !== "undefined" && scope.crossOriginIsolated === true;
    const table = buildMessages();
    const histogram = new Int32Array(MINUTES * LEVELS.length);
    const size = count + room;
    const cols: LogColumns | null = statsOnly
        ? null
        : {
              id: make(Int32Array, size, shared),
              time: make(Float64Array, size, shared),
              level: make(Uint8Array, size, shared),
              service: make(Uint8Array, size, shared),
              host: make(Uint8Array, size, shared),
              trace: make(Int32Array, size, shared),
              message: make(Uint16Array, size, shared),
          };
    let m = 0;
    let incident = isIncident(0);
    for (let i = 0; i < count; i++) {
        if (starts[m + 1] <= i) {
            m = minuteOfLine(starts, i, m);
            incident = isIncident(m);
        }
        const level = levelOf(i, incident);
        histogram[m * LEVELS.length + level]++;
        if (cols) {
            const service = serviceOf(i);
            cols.id[i] = i;
            cols.time[i] = timeOf(base, starts, m, i);
            // Interned columns hold dict index + 1; 0 is null.
            cols.level[i] = level + 1;
            cols.service[i] = service + 1;
            cols.host[i] = hostOf(i, service) + 1;
            cols.trace[i] = traceOf(i);
            cols.message[i] = messageOf(table, i, service, level) + 1;
        }
        if ((i & (PROGRESS_EVERY - 1)) === PROGRESS_EVERY - 1)
            scope.postMessage({ type: "progress", done: i + 1 });
    }
    // The tail's room reads as null until rows land there.
    cols?.time.fill(NaN, count);
    const transfer: Transferable[] = [histogram.buffer];
    if (cols && !shared) for (const a of Object.values(cols)) transfer.push(a.buffer);
    scope.postMessage({ type: "done", columns: cols, messages: table.dict, histogram }, transfer);
};
`;export{e as default};