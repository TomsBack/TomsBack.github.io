var e=`// One IndexedDB source for every Customers view: the million rows load once into the browser's
// database, and edits queue there until the (in-page) server takes them.
import {
    createIdbDataSource,
    type DataSource,
    type DataSourceRequest,
    type OfflineChange,
    type OfflineSyncResult,
} from "../../../../../index";
import { CUSTOMER_COUNT } from "../../data/entities";
import type { CustomerRow } from "./customerRow";

type Values = Record<string, unknown>;

/** The account server the offline queue syncs to: it answers after 400 ms, or fails while offline. */
const createServer = () => {
    const theirs = new Map<string, Values>();
    const listeners = new Set<() => void>();
    const state = { online: true, saved: 0 };
    const emit = () => listeners.forEach((l) => l());
    const wait = (ms: number, signal: AbortSignal) =>
        new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, ms);
            signal.addEventListener("abort", () => {
                clearTimeout(timer);
                reject(signal.reason);
            });
        });
    return {
        state,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
        setOnline(online: boolean) {
            state.online = online;
            emit();
        },
        /** A colleague changes a customer on the server, so the next sync of that row conflicts. */
        editElsewhere(rowId: string, values: Values) {
            theirs.set(rowId, { ...theirs.get(rowId), ...values });
            emit();
        },
        async sync(
            changes: OfflineChange<CustomerRow>[],
            { signal }: { signal: AbortSignal },
        ): Promise<OfflineSyncResult<CustomerRow>> {
            await wait(400, signal);
            if (!state.online) throw new Error("No connection");
            const rejected: OfflineSyncResult<CustomerRow>["rejected"] = [];
            for (const change of changes) {
                const server = theirs.get(change.rowId);
                const previous = (change.previous ?? {}) as Values;
                const values = (change.values ?? {}) as Values;
                const clash =
                    server &&
                    Object.keys(values).some((f) => f in server && server[f] !== previous[f]);
                if (clash) {
                    rejected.push({
                        id: change.id,
                        row: { ...previous, ...server } as unknown as CustomerRow,
                    });
                    continue;
                }
                if (change.type === "update") theirs.set(change.rowId, { ...server, ...values });
                state.saved++;
            }
            emit();
            return { rejected };
        },
    };
};

export const customerServer = createServer();

// The group rows and footer totals the workers compute.
export const AGGREGATES = { creditLimit: "sum", balance: "sum", orders: "sum" } as const;

const workers = Math.max(
    1,
    Math.min(4, Math.floor((globalThis.navigator?.hardwareConcurrency ?? 2) / 2)),
);

const source = createIdbDataSource<CustomerRow>({
    rowCount: CUSTOMER_COUNT,
    databaseName: "meridian-atlas-customers",
    storeName: "customers",
    version: "v1",
    getRowId: (c) => String(c.id),
    workerCount: workers,
    workerFactory: () =>
        new Worker(new URL("./customersWorker.ts", import.meta.url), { type: "module" }),
    schemaHint: [
        { id: "id", kind: "int32" },
        { id: "creditLimit", kind: "float64" },
        { id: "balance", kind: "float64" },
        { id: "orders", kind: "int32" },
        { id: "rating", kind: "int32" },
        { id: "since", kind: "timestamp" },
        { id: "lastOrder", kind: "timestamp" },
    ],
    internHints: [
        { id: "segment", dict: ["Consumer", "Small business", "Enterprise", "Public sector"] },
        { id: "region", dict: ["Europe", "Americas", "Asia Pacific"] },
        { id: "status", dict: ["Active", "On hold", "Closed"] },
    ],
    skipThickStore: true,
    aggregationModel: AGGREGATES,
    offline: { sync: customerServer.sync },
});
source.prewarm?.().catch(() => {});

/** The last ungrouped request the grid sent: the pinned region totals repeat its filters. */
let lastRequest: DataSourceRequest | null = null;
const requestListeners = new Set<() => void>();

// The grid owns the request; reading it through the source is the only way to learn the filters a
// data-source grid applied (see the report's gaps table).
export const customerSource: DataSource<CustomerRow> = new Proxy(source, {
    get(target, key, receiver) {
        if (key === "fetch") {
            return (
                request: DataSourceRequest,
                options: Parameters<DataSource<CustomerRow>["fetch"]>[1],
            ) => {
                if (
                    !request.groupBy?.length &&
                    !request.groupKeys &&
                    request.pagination.pageSize > 0
                ) {
                    const changed =
                        !lastRequest ||
                        lastRequest.quickFilter !== request.quickFilter ||
                        lastRequest.columnFilters !== request.columnFilters;
                    lastRequest = request;
                    if (changed) requestListeners.forEach((l) => l());
                }
                return target.fetch(request, options);
            };
        }
        const value = Reflect.get(target, key, receiver) as unknown;
        return typeof value === "function"
            ? (value as (...a: unknown[]) => unknown).bind(target)
            : value;
    },
});

export const subscribeRequests = (listener: () => void): (() => void) => {
    requestListeners.add(listener);
    return () => void requestListeners.delete(listener);
};

export interface RegionTotal {
    readonly region: string;
    readonly customers: number;
    readonly creditLimit: number;
    readonly balance: number;
    readonly orders: number;
}

/** Totals per region of the rows the grid's filters and search keep. */
export const regionTotals = async (signal: AbortSignal): Promise<RegionTotal[]> => {
    const base = lastRequest;
    const result = await source.fetch(
        {
            sorting: [{ id: "region", desc: false }],
            columnFilters: base?.columnFilters ?? [],
            quickFilter: base?.quickFilter,
            quickFilterColumns: base?.quickFilterColumns,
            pagination: { pageIndex: 0, pageSize: 10 },
            groupBy: ["region"],
            groupKeys: [],
            aggregationModel: AGGREGATES,
        },
        { signal },
    );
    return result.rows.map((row) => ({
        region: String(source.getGroupKey?.(row) ?? row.region),
        customers: source.getChildrenCount?.(row) ?? 0,
        creditLimit: Number(row.creditLimit) || 0,
        balance: Number(row.balance) || 0,
        orders: Number(row.orders) || 0,
    }));
};
`;export{e as default};