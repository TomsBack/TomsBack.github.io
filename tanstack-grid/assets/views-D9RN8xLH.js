var e=`// Named views of the order grid: built-in ones made from filter builders, and the ones people
// save, kept in localStorage as the grid's own serialized state.
import {
    deserializeGridState,
    greaterThan,
    inSet,
    lessThan,
    matchRules,
    serializeGridState,
    type GridState,
    type PersistedState,
} from "../../../../../index";
import { DAY, OPEN_STATUSES, TODAY } from "./data/orderModel";
import type { OrdersText } from "./i18n";

export type ViewState = Partial<
    Pick<GridState, "sorting" | "columnFilters" | "grouping" | "columnVisibility" | "columnOrder">
>;

export interface OrdersView {
    readonly id: string;
    /** Built-in views name a key of the module's words; saved views carry their own name. */
    readonly nameKey?: keyof OrdersText;
    readonly name?: string;
    readonly state: ViewState;
}

const NEWEST_FIRST = [{ id: "id", desc: true }];

/** The view slices every view sets, so switching views never keeps another's filter. */
const view = (state: ViewState): ViewState => ({
    sorting: NEWEST_FIRST,
    columnFilters: [],
    grouping: [],
    ...state,
});

export const BUILT_IN_VIEWS: readonly OrdersView[] = [
    { id: "all", nameKey: "viewAllOrders", state: view({}) },
    {
        id: "open",
        nameKey: "viewOpen",
        state: view({
            sorting: [{ id: "orderDate", desc: false }],
            columnFilters: [{ id: "status", value: inSet(OPEN_STATUSES) }],
        }),
    },
    {
        id: "late",
        nameKey: "viewLate",
        state: view({
            sorting: [{ id: "orderDate", desc: false }],
            columnFilters: [
                { id: "status", value: inSet(OPEN_STATUSES) },
                // Standard orders promise shipment in 5 days.
                {
                    id: "orderDate",
                    value: matchRules(lessThan("orderDate", new Date(TODAY - 5 * DAY))),
                },
            ],
        }),
    },
    {
        id: "unpaid",
        nameKey: "viewUnpaid",
        state: view({
            sorting: [{ id: "total", desc: true }],
            columnFilters: [
                { id: "status", value: inSet(["Delivered"]) },
                { id: "paid", value: inSet([false]) },
            ],
        }),
    },
    {
        id: "by-status",
        nameKey: "viewByStatus",
        state: view({ grouping: ["status"], sorting: [{ id: "total", desc: true }] }),
    },
    {
        id: "by-region",
        nameKey: "viewByRegion",
        state: view({ grouping: ["region", "country"], sorting: [{ id: "total", desc: true }] }),
    },
    {
        id: "big-europe",
        nameKey: "viewBigEurope",
        state: view({
            sorting: [{ id: "total", desc: true }],
            columnFilters: [
                { id: "region", value: inSet(["Europe"]) },
                { id: "total", value: matchRules(greaterThan("total", 2_000)) },
            ],
        }),
    },
];

const STORAGE_KEY = "atlas-orders-views";

interface StoredView {
    id: string;
    name: string;
    state: string;
}

export function readSavedViews(): OrdersView[] {
    try {
        const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
        if (!raw) return [];
        return (JSON.parse(raw) as StoredView[]).map((v) => ({
            id: v.id,
            name: v.name,
            state: deserializeGridState(v.state) as ViewState,
        }));
    } catch {
        return [];
    }
}

export function writeSavedViews(views: readonly OrdersView[]): void {
    const stored: StoredView[] = views.map((v) => ({
        id: v.id,
        name: v.name ?? v.id,
        state: serializeGridState(v.state as PersistedState),
    }));
    try {
        globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
        // Private mode or a full quota: the views last until the page closes.
    }
}

export const viewName = (v: OrdersView, t: OrdersText): string =>
    v.nameKey ? t[v.nameKey] : (v.name ?? v.id);
`;export{e as default};