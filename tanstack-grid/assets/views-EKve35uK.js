var e=`import { inSet, lessThan, matchRules, notInSet, type GridState } from "../../../index";
import { ME, today } from "./tasks";

export interface SavedView {
    name: string;
    state: Partial<GridState>;
}

const byDue: GridState["sorting"] = [{ id: "due", desc: false }];
const openOnly = { id: "status", value: notInSet(["Done"]) };

/** Built-in views; each sets filters, grouping and sorting, so switching never mixes two. */
export const builtInViews = (): SavedView[] => [
    {
        name: "By status",
        state: { columnFilters: [], grouping: ["status"], sorting: byDue, globalFilter: "" },
    },
    {
        name: "My open tasks",
        state: {
            columnFilters: [{ id: "assignee", value: inSet([ME]) }, openOnly],
            grouping: [],
            sorting: byDue,
            globalFilter: "",
        },
    },
    {
        name: "Overdue",
        state: {
            columnFilters: [{ id: "due", value: matchRules(lessThan("due", today())) }, openOnly],
            grouping: ["assignee"],
            sorting: byDue,
            globalFilter: "",
        },
    },
    {
        name: "By assignee",
        state: {
            columnFilters: [],
            grouping: ["assignee", "status"],
            sorting: [{ id: "priority", desc: true }],
            globalFilter: "",
        },
    },
];

const STORAGE_KEY = "tg-demo-project-tracker-views";

// Filters hold Sets and Dates, which JSON drops: tag them, as the grid's persistence does.
const encode = (value: unknown): unknown => {
    if (value instanceof Date) return { $date: value.toISOString() };
    if (value instanceof Set) return { $set: [...value].map(encode) };
    if (Array.isArray(value)) return value.map(encode);
    if (value && typeof value === "object")
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
    return value;
};

const decode = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(decode);
    if (!value || typeof value !== "object") return value;
    const record = value as Record<string, unknown>;
    if (typeof record.$date === "string") return new Date(record.$date);
    if (Array.isArray(record.$set)) return new Set(record.$set.map(decode));
    return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, decode(v)]));
};

export const readSavedViews = (): SavedView[] => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? decode(JSON.parse(raw)) : [];
        return Array.isArray(parsed) ? (parsed as SavedView[]) : [];
    } catch {
        return [];
    }
};

export const writeSavedViews = (views: SavedView[]): void => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(encode(views)));
    } catch {
        // Private mode or a full quota: the views last until reload.
    }
};
`;export{e as default};