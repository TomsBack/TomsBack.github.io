var e=`// The focused view in the address bar: \`?demo=atlas&view=customers&p.customerId=42&s.region=Europe\`.
// \`p.\` keys are the link's params, \`s.\` keys the module state listed in its \`urlKeys\`.
import type { AtlasLink, AtlasParamValue } from "../contract";

const PARAM = "p.";
const STATE = "s.";
const VIEW = "view";
const SPLIT = "with";

const AMBIGUOUS = /^(-?\\d+(\\.\\d+)?|true|false|null|\\[.*\\]|".*")$/s;

/** A value as URL text: plain strings stay plain unless they would read back as another type. */
export const encodeValue = (value: unknown): string =>
    typeof value === "string" && !AMBIGUOUS.test(value) ? value : JSON.stringify(value);

export const decodeValue = (text: string): unknown => {
    if (!AMBIGUOUS.test(text)) return text;
    try {
        return JSON.parse(text) as unknown;
    } catch {
        return text;
    }
};

export interface UrlView {
    readonly link: AtlasLink;
    readonly state: Readonly<Record<string, unknown>>;
    /** The module shown in the second pane. */
    readonly split?: string;
}

const isParam = (v: unknown): v is AtlasParamValue =>
    typeof v === "string" ||
    typeof v === "number" ||
    typeof v === "boolean" ||
    (Array.isArray(v) && v.every((x) => typeof x === "string" || typeof x === "number"));

/** The view the URL names, or null without \`view\`. */
export const readUrlView = (search: string): UrlView | null => {
    const query = new URLSearchParams(search);
    const module = query.get(VIEW);
    if (!module) return null;
    const params: Record<string, AtlasParamValue> = {};
    const state: Record<string, unknown> = {};
    for (const [key, raw] of query) {
        if (key.startsWith(PARAM)) {
            const value = decodeValue(raw);
            if (isParam(value)) params[key.slice(PARAM.length)] = value;
        } else if (key.startsWith(STATE)) {
            state[key.slice(STATE.length)] = decodeValue(raw);
        }
    }
    const split = query.get(SPLIT) ?? undefined;
    return {
        link: Object.keys(params).length > 0 ? { module, params } : { module },
        state,
        split,
    };
};

/** \`search\` with the Atlas keys replaced by \`view\`; every other key (demo, tab) stays. */
export const writeUrlView = (
    search: string,
    view: UrlView | null,
    urlKeys: readonly string[] = [],
): string => {
    const query = new URLSearchParams(search);
    for (const key of [...query.keys()]) {
        if (key === VIEW || key === SPLIT || key.startsWith(PARAM) || key.startsWith(STATE)) {
            query.delete(key);
        }
    }
    if (view) {
        query.set(VIEW, view.link.module);
        for (const [key, value] of Object.entries(view.link.params ?? {})) {
            query.set(PARAM + key, encodeValue(value));
        }
        for (const key of urlKeys) {
            const value = view.state[key];
            if (value !== undefined && value !== null && value !== "") {
                query.set(STATE + key, encodeValue(value));
            }
        }
        if (view.split) query.set(SPLIT, view.split);
    }
    const text = query.toString();
    return text ? \`?\${text}\` : "";
};
`;export{e as default};