var e=`// The orders of this page: built once in a worker, then held by one columnar source that every
// view of the module shares, so an edit in one view shows in the others.
import {
    createColumnarDataSource,
    type ColumnarDataSource,
    type DataSourceRowUpdate,
} from "../../../../../../index";
import { customer, product } from "../../../data/entities";
import { rowsParam } from "../../../../../data/d3-random";
import type { GenerateMessage, GenerateRequest } from "./ordersWorker";
import {
    generatedLines,
    lineAmount,
    linesTotal,
    MONTHS,
    type Order,
    type OrderLine,
} from "./orderModel";

export const ORDER_COUNT = rowsParam(10_000_000);
/** Orders entered on this page append into this room without copying the columns. */
const ROOM = 20_000;

export interface LoadState {
    /** "streaming": the newest orders show while the rest are built. */
    phase: "idle" | "generating" | "indexing" | "streaming" | "ready" | "error";
    done: number;
    total: number;
    /** Ms from the start to the first rows, and to every row. */
    firstMs?: number;
    readyMs?: number;
    error?: string;
}

type Listener = () => void;

let state: LoadState = { phase: "idle", done: 0, total: ORDER_COUNT };
let source: ColumnarDataSource<Order> | null = null;
let loading: Promise<ColumnarDataSource<Order>> | null = null;
const listeners = new Set<Listener>();

const setState = (next: LoadState) => {
    state = next;
    for (const l of listeners) l();
};

export const subscribeLoad = (listener: Listener) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};
export const getLoadState = () => state;

export const orderId = (o: Order) => String(o.id);

const savedListeners = new Set<(ids: readonly string[]) => void>();

/** Runs after every save to the orders, from a cell edit, a bulk change or the detail panel. */
export const subscribeSaved = (listener: (ids: readonly string[]) => void) => {
    savedListeners.add(listener);
    return () => {
        savedListeners.delete(listener);
    };
};

/** The source with a save event: the grid's own cell edits tell the workspace too. */
function withSaveEvents(ds: ColumnarDataSource<Order>): ColumnarDataSource<Order> {
    return {
        ...ds,
        get rowCount() {
            return ds.rowCount;
        },
        async updateRows(updates, options) {
            await ds.updateRows!(updates, options);
            const ids = updates.map((u) => u.rowId);
            for (const l of savedListeners) l(ids);
        },
    };
}

let complete: Promise<void> | null = null;
let markComplete = () => {};

/** Resolves once every order is built: totals, pivots and new orders wait for it. */
export const whenComplete = (): Promise<void> =>
    (complete ??= new Promise<void>((resolve) => (markComplete = resolve)));

/**
 * Starts the build on first call and resolves with the source once the newest orders are in;
 * the rest stream in behind them (\`getLoadState().phase\` "streaming"). Later calls get the same source.
 */
export function loadOrders(): Promise<ColumnarDataSource<Order>> {
    if (loading) return loading;
    void whenComplete();
    const started = performance.now();
    setState({ phase: "generating", done: 0, total: ORDER_COUNT });
    loading = new Promise<ColumnarDataSource<Order>>((resolve, reject) => {
        const worker = new Worker(new URL("./ordersWorker.ts", import.meta.url), {
            type: "module",
        });
        let ds: ColumnarDataSource<Order> | null = null;
        // Streamed steps queue behind the first rows' indexing, in order.
        let steps: Promise<unknown> = Promise.resolve();
        // Rows the grid has, and customer names the worker added since.
        let shownTo = 0;
        const names: string[] = [];
        const fail = (message: string) => {
            worker.terminate();
            loading = null;
            setState({ ...state, phase: "error", error: message });
            reject(new Error(message));
        };
        worker.onerror = (e) => fail(e.message);
        worker.onmessage = (e: MessageEvent<GenerateMessage>) => {
            const msg = e.data;
            if (msg.type === "first") {
                const created = withSaveEvents(
                    createColumnarDataSource<Order>({
                        columns: { ...msg.columns },
                        rowCount: msg.rowCount,
                        getRowId: orderId,
                    }),
                );
                ds = created;
                shownTo = msg.rowCount;
                setState({ phase: "indexing", done: msg.rowCount, total: ORDER_COUNT });
                steps = created.prepare!().then(
                    () => {
                        source = created;
                        const firstMs = performance.now() - started;
                        setState({
                            phase: "streaming",
                            done: msg.rowCount,
                            total: ORDER_COUNT,
                            firstMs,
                        });
                        resolve(created);
                        // The columns' room past the first rows is settled: the worker may write it.
                        worker.postMessage({ type: "continue" } satisfies GenerateRequest);
                    },
                    (error: unknown) => fail(String(error)),
                );
                return;
            }
            const current = ds;
            if (!current) return;
            if (msg.type === "rows") {
                names.push(...msg.names);
                setState({ ...state, done: msg.to });
                // Each new row count costs the grid a pass over every row: grow a few times, 5x each.
                if (msg.to < Math.min(shownTo * 5, ORDER_COUNT)) return;
                shownTo = msg.to;
                const added = names.splice(0);
                steps = steps.then(() =>
                    current.appendWrittenRows(
                        msg.to,
                        added.length ? { customer: added } : undefined,
                    ),
                );
                return;
            }
            steps = steps.then(() => {
                worker.terminate();
                setState({
                    ...state,
                    phase: "ready",
                    done: ORDER_COUNT,
                    readyMs: performance.now() - started,
                });
                markComplete();
            });
        };
        const request: GenerateRequest = { type: "start", rows: ORDER_COUNT, room: ROOM };
        worker.postMessage(request);
    });
    return loading;
}

export const ordersSource = () => source;

// Lines saved on this page by order id; others are rebuilt from the id.
const savedLines = new Map<number, readonly OrderLine[]>();
const lineListeners = new Set<Listener>();
let linesVersion = 0;

export const subscribeLines = (listener: Listener) => {
    lineListeners.add(listener);
    return () => {
        lineListeners.delete(listener);
    };
};
export const getLinesVersion = () => linesVersion;

export const linesOf = (order: Pick<Order, "id" | "segment">): readonly OrderLine[] =>
    savedLines.get(order.id) ??
    generatedLines(order.id, order.segment, (productId) => product(productId).price);

/**
 * Saves an order's lines and writes the new line count, units and total to the order, so sorts,
 * groups, the pivot and footer totals see them.
 */
export async function saveLines(order: Order, lines: readonly OrderLine[]): Promise<void> {
    const ds = source;
    if (!ds) throw new Error("Orders are still loading");
    const values = {
        lines: lines.length,
        units: lines.reduce((s, l) => s + l.quantity, 0),
        total: linesTotal(lines),
    };
    await ds.updateRows!(
        [
            {
                rowId: orderId(order),
                row: order,
                values,
                previous: { lines: order.lines, units: order.units, total: order.total },
            },
        ],
        { signal: new AbortController().signal },
    );
    savedLines.set(order.id, lines);
    linesVersion++;
    for (const l of lineListeners) l();
}

/** One undoable change of many orders: what each field held before and after. */
export interface BulkChange {
    readonly label: string;
    readonly updates: readonly DataSourceRowUpdate<Order>[];
}

/** Writes \`values\` to every row; returns the change for the undo stack. */
export async function changeOrders(
    rows: readonly Order[],
    values: Partial<Pick<Order, "status" | "priority" | "warehouse" | "paid">>,
    label: string,
): Promise<BulkChange> {
    const ds = source;
    if (!ds) throw new Error("Orders are still loading");
    const fields = Object.keys(values) as (keyof typeof values)[];
    const updates = rows.map((row) => ({
        rowId: orderId(row),
        row,
        values: { ...values },
        previous: Object.fromEntries(fields.map((f) => [f, row[f]])),
    }));
    await ds.updateRows!(updates, { signal: new AbortController().signal });
    return { label, updates };
}

/** Puts back what a change wrote (\`redo\` false) or writes it again. */
export async function replayChange(change: BulkChange, redo: boolean): Promise<void> {
    const ds = source;
    if (!ds) return;
    await ds.updateRows!(
        change.updates.map((u) => ({
            ...u,
            values: redo ? u.values : u.previous,
            previous: redo ? u.previous : u.values,
        })),
        { signal: new AbortController().signal },
    );
}

/** A new order from the entry dialog, numbered after the last one. */
export async function addOrder(draft: {
    customerId: number;
    channel: string;
    priority: Order["priority"];
    warehouse: string;
    lines: readonly OrderLine[];
    paid: boolean;
}): Promise<Order> {
    await whenComplete();
    const ds = source;
    if (!ds) throw new Error("Orders are still loading");
    const c = customer(draft.customerId);
    const now = new Date();
    // Ids run 1 to ORDER_COUNT, then count the orders entered here.
    const id = ds.rowCount + 1;
    const order: Order = {
        id,
        orderDate: now,
        month: MONTHS.at(-1)!,
        customerId: c.id,
        customer: c.name,
        segment: c.segment,
        country: c.country,
        region: c.region,
        channel: draft.channel,
        status: "Confirmed",
        priority: draft.priority,
        warehouse: draft.warehouse,
        rep: "You",
        lines: draft.lines.length,
        units: draft.lines.reduce((s, l) => s + l.quantity, 0),
        total: linesTotal(draft.lines),
        shipDate: null,
        paid: draft.paid,
    };
    const lines = draft.lines.map((l, k) => ({ ...l, lineId: \`\${id}-\${k + 1}\` }));
    savedLines.set(id, lines);
    await ds.appendRows([order]);
    linesVersion++;
    for (const l of lineListeners) l();
    return order;
}

export { lineAmount };
`;export{e as default};