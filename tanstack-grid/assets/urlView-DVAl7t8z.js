var e=`import {
    deserializeGridState,
    serializeGridState,
    type GridState,
    type GridStateKey,
} from "../../../index";
import { COLUMN_IDS } from "./userColumns";

/** The slices a link carries: sort, filters, search, page and the column layout. */
export const VIEW_KEYS: readonly GridStateKey[] = [
    "sorting",
    "columnFilters",
    "globalFilter",
    "pagination",
    "columnVisibility",
    "columnOrder",
    "columnSizing",
    "columnPinning",
];

export type View = Partial<GridState>;

export const PAGE_SIZES = [10, 25, 50, 100];

/** What a link without \`view\` shows. */
export const DEFAULT_VIEW: View = {
    sorting: [],
    columnFilters: [],
    globalFilter: "",
    pagination: { pageIndex: 0, pageSize: 25 },
    columnVisibility: Object.fromEntries(COLUMN_IDS.map((id) => [id, id !== "created"])),
    columnOrder: COLUMN_IDS,
    columnSizing: {},
    columnPinning: { start: [], end: ["actions"] },
};

const PARAM = "view";
const same = (key: GridStateKey, a: unknown, b: unknown) =>
    serializeGridState({ [key]: a }) === serializeGridState({ [key]: b });

/** The slices of \`view\` that differ from the default, as one JSON value. */
export const encodeView = (view: View): string | null => {
    const diff: View = {};
    for (const key of VIEW_KEYS)
        if (view[key] !== undefined && !same(key, view[key], DEFAULT_VIEW[key]))
            (diff as Record<string, unknown>)[key] = view[key];
    return Object.keys(diff).length ? serializeGridState(diff) : null;
};

/** Every view slice: the default, overwritten by what \`raw\` holds. Bad JSON reads as the default. */
export const decodeView = (raw: string | null): View => {
    if (!raw) return DEFAULT_VIEW;
    try {
        const parsed = deserializeGridState(raw) as Record<string, unknown>;
        const out: Record<string, unknown> = { ...DEFAULT_VIEW };
        for (const key of VIEW_KEYS) if (parsed[key] !== undefined) out[key] = parsed[key];
        return out as View;
    } catch {
        return DEFAULT_VIEW;
    }
};

export const readUrlView = (search: string): View =>
    decodeView(new URLSearchParams(search).get(PARAM));

/** \`href\` with \`view\` written over its own \`view\` parameter; other parameters stay. */
export const hrefWithView = (href: string, view: View): string => {
    const url = new URL(href);
    const encoded = encodeView(view);
    if (encoded === null) url.searchParams.delete(PARAM);
    else url.searchParams.set(PARAM, encoded);
    return url.toString();
};

/** True when two views differ only in their search text: typing replaces the entry, never adds one. */
export const onlySearchDiffers = (a: View, b: View): boolean =>
    VIEW_KEYS.every((key) => key === "globalFilter" || same(key, a[key], b[key]));
`;export{e as default};