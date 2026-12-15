var e=`// The workspace layout as plain data: open views, their tabs in one or two panes, which pane has
// the focus. Every change is a pure function, so saving, the URL and history replay stay simple.
import type { AtlasLink } from "../contract";

export type AtlasParams = AtlasLink["params"];
export type ModuleState = Readonly<Record<string, unknown>>;

export interface AtlasView {
    readonly id: string;
    readonly module: string;
    readonly params?: AtlasParams;
    readonly state: ModuleState;
}

export interface AtlasPane {
    readonly tabs: readonly string[];
    readonly active: string | null;
}

export interface AtlasLayout {
    readonly views: Readonly<Record<string, AtlasView>>;
    /** One pane, or two side by side. */
    readonly panes: readonly AtlasPane[];
    readonly focus: number;
    /** Width of the first pane as a fraction, while split. */
    readonly ratio: number;
}

export const EMPTY_LAYOUT: AtlasLayout = {
    views: {},
    panes: [{ tabs: [], active: null }],
    focus: 0,
    ratio: 0.5,
};

const nextId = (layout: AtlasLayout): string => {
    let max = 0;
    for (const id of Object.keys(layout.views)) max = Math.max(max, Number(id.slice(1)) || 0);
    return \`v\${max + 1}\`;
};

const withPane = (layout: AtlasLayout, index: number, pane: AtlasPane): AtlasLayout => ({
    ...layout,
    panes: layout.panes.map((p, i) => (i === index ? pane : p)),
});

/** The pane that holds \`viewId\`, or -1. */
export const paneOf = (layout: AtlasLayout, viewId: string): number =>
    layout.panes.findIndex((p) => p.tabs.includes(viewId));

/** The view in front of the focused pane. */
export const focusedView = (layout: AtlasLayout): AtlasView | null => {
    const id = layout.panes[layout.focus]?.active;
    return id ? (layout.views[id] ?? null) : null;
};

/** Drops empty panes; the focus follows its pane. */
const tidy = (layout: AtlasLayout): AtlasLayout => {
    if (layout.panes.length < 2 || layout.panes.every((p) => p.tabs.length > 0)) return layout;
    const kept = layout.panes.filter((p) => p.tabs.length > 0);
    const panes = kept.length > 0 ? kept : [{ tabs: [], active: null }];
    const focused = layout.panes[layout.focus];
    const focus = Math.max(0, panes.indexOf(focused));
    return { ...layout, panes, focus };
};

const addView = (
    layout: AtlasLayout,
    pane: number,
    view: Omit<AtlasView, "id">,
    after?: string,
): [AtlasLayout, string] => {
    const id = nextId(layout);
    const target = layout.panes[pane] ?? { tabs: [], active: null };
    const at = after ? target.tabs.indexOf(after) + 1 : target.tabs.length;
    const tabs = [...target.tabs];
    tabs.splice(at > 0 ? at : tabs.length, 0, id);
    const panes = [...layout.panes];
    panes[pane] = { tabs, active: id };
    return [
        { ...layout, views: { ...layout.views, [id]: { ...view, id } }, panes, focus: pane },
        id,
    ];
};

export interface OpenOptions {
    /** Always a new tab, even when the module is open. */
    readonly newTab?: boolean;
    /** The pane to open in; default the focused one. */
    readonly pane?: number;
}

/**
 * Opens \`link\`: the module's view in the target pane comes to the front with the link's params
 * (then any pane's), else a new tab opens there. Returns the layout and the view's id.
 */
export const openLink = (
    layout: AtlasLayout,
    link: AtlasLink,
    options: OpenOptions = {},
): [AtlasLayout, string] => {
    const pane = Math.min(options.pane ?? layout.focus, layout.panes.length);
    if (!options.newTab) {
        const inPane = (p: number) => {
            const tabs = layout.panes[p]?.tabs ?? [];
            const active = layout.panes[p]?.active;
            if (active && layout.views[active]?.module === link.module) return active;
            return tabs.find((id) => layout.views[id]?.module === link.module);
        };
        const order = [pane, ...layout.panes.map((_, i) => i).filter((i) => i !== pane)];
        for (const p of order) {
            const id = inPane(p);
            if (!id) continue;
            const view = layout.views[id];
            const next = link.params ? { ...view, params: link.params } : view;
            const moved = withPane({ ...layout, focus: p }, p, { ...layout.panes[p], active: id });
            return [{ ...moved, views: { ...moved.views, [id]: next } }, id];
        }
    }
    const fresh = pane >= layout.panes.length ? withSecondPane(layout) : layout;
    return addView(fresh, pane, { module: link.module, params: link.params, state: {} });
};

const withSecondPane = (layout: AtlasLayout): AtlasLayout =>
    layout.panes.length > 1
        ? layout
        : { ...layout, panes: [...layout.panes, { tabs: [], active: null }] };

export const activate = (layout: AtlasLayout, viewId: string): AtlasLayout => {
    const p = paneOf(layout, viewId);
    if (p < 0) return layout;
    return withPane({ ...layout, focus: p }, p, { ...layout.panes[p], active: viewId });
};

export const closeView = (layout: AtlasLayout, viewId: string): AtlasLayout => {
    const p = paneOf(layout, viewId);
    if (p < 0) return layout;
    const pane = layout.panes[p];
    const at = pane.tabs.indexOf(viewId);
    const tabs = pane.tabs.filter((id) => id !== viewId);
    const active =
        pane.active === viewId ? (tabs[Math.min(at, tabs.length - 1)] ?? null) : pane.active;
    const { [viewId]: _closed, ...views } = layout.views;
    return tidy(withPane({ ...layout, views }, p, { tabs, active }));
};

export const closeOthers = (layout: AtlasLayout, viewId: string): AtlasLayout => {
    const p = paneOf(layout, viewId);
    if (p < 0) return layout;
    const views: Record<string, AtlasView> = {};
    for (const [id, view] of Object.entries(layout.views)) {
        if (id === viewId || !layout.panes[p].tabs.includes(id)) views[id] = view;
    }
    return withPane({ ...layout, views, focus: p }, p, { tabs: [viewId], active: viewId });
};

export const duplicateView = (layout: AtlasLayout, viewId: string): [AtlasLayout, string] => {
    const view = layout.views[viewId];
    const p = paneOf(layout, viewId);
    if (!view || p < 0) return [layout, viewId];
    return addView(
        layout,
        p,
        { module: view.module, params: view.params, state: view.state },
        viewId,
    );
};

/** Moves a view to the other pane, opening a second pane when there is one. */
export const moveToOtherPane = (layout: AtlasLayout, viewId: string): AtlasLayout => {
    const from = paneOf(layout, viewId);
    if (from < 0) return layout;
    const split = withSecondPane(layout);
    const to = from === 0 ? 1 : 0;
    const source = split.panes[from];
    const tabs = source.tabs.filter((id) => id !== viewId);
    const left = {
        tabs,
        active: source.active === viewId ? (tabs[tabs.length - 1] ?? null) : source.active,
    };
    const target = split.panes[to];
    const moved = withPane(withPane(split, from, left), to, {
        tabs: [...target.tabs, viewId],
        active: viewId,
    });
    return tidy({ ...moved, focus: to });
};

/** Split view: the focused tab moves to a second pane, or a copy of it when it is alone. */
export const splitView = (layout: AtlasLayout): AtlasLayout => {
    if (layout.panes.length > 1) return layout;
    const pane = layout.panes[0];
    if (!pane.active) return layout;
    if (pane.tabs.length > 1) return moveToOtherPane(layout, pane.active);
    const view = layout.views[pane.active];
    const [next] = addView(withSecondPane(layout), 1, {
        module: view.module,
        params: view.params,
        state: view.state,
    });
    return next;
};

/** One pane again: the second pane's tabs join the first. */
export const unsplit = (layout: AtlasLayout): AtlasLayout => {
    if (layout.panes.length < 2) return layout;
    const [a, b] = layout.panes;
    const focused = layout.panes[layout.focus].active;
    return {
        ...layout,
        panes: [{ tabs: [...a.tabs, ...b.tabs], active: focused ?? a.active ?? b.active }],
        focus: 0,
    };
};

export const setViewState = (
    layout: AtlasLayout,
    viewId: string,
    state: ModuleState,
): AtlasLayout => {
    const view = layout.views[viewId];
    if (!view || view.state === state) return layout;
    return { ...layout, views: { ...layout.views, [viewId]: { ...view, state } } };
};

export const focusPane = (layout: AtlasLayout, pane: number): AtlasLayout =>
    pane === layout.focus || pane >= layout.panes.length ? layout : { ...layout, focus: pane };

/** The next (1) or previous (-1) tab of the focused pane, wrapping around. */
export const cycleTab = (layout: AtlasLayout, step: 1 | -1): AtlasLayout => {
    const pane = layout.panes[layout.focus];
    if (!pane.active || pane.tabs.length < 2) return layout;
    const at = pane.tabs.indexOf(pane.active);
    const next = pane.tabs[(at + step + pane.tabs.length) % pane.tabs.length];
    return withPane(layout, layout.focus, { ...pane, active: next });
};

export const setRatio = (layout: AtlasLayout, ratio: number): AtlasLayout => ({
    ...layout,
    ratio: Math.min(0.8, Math.max(0.2, ratio)),
});

/** Same module views get a number from the second on: "Orders", "Orders 2". */
export const tabNumber = (layout: AtlasLayout, viewId: string): number => {
    const view = layout.views[viewId];
    if (!view) return 1;
    const same = Object.keys(layout.views)
        .filter((id) => layout.views[id].module === view.module)
        .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    return same.indexOf(viewId) + 1;
};

/** A layout read from storage or the URL, with unknown modules and broken references dropped. */
export const sanitizeLayout = (raw: unknown, known: ReadonlySet<string>): AtlasLayout | null => {
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Partial<AtlasLayout>;
    if (!r.views || !Array.isArray(r.panes)) return null;
    const views: Record<string, AtlasView> = {};
    for (const [id, v] of Object.entries(r.views)) {
        if (v && typeof v === "object" && known.has(v.module)) {
            views[id] = { id, module: v.module, params: v.params, state: v.state ?? {} };
        }
    }
    const panes = r.panes.slice(0, 2).map((p) => {
        const tabs = ((p?.tabs ?? []) as readonly string[]).filter((id) => id in views);
        return {
            tabs,
            active: p?.active && tabs.includes(p.active) ? p.active : (tabs[0] ?? null),
        };
    });
    const layout: AtlasLayout = {
        views,
        panes: panes.length > 0 ? panes : EMPTY_LAYOUT.panes,
        focus: Math.min(r.focus ?? 0, Math.max(0, panes.length - 1)),
        ratio: typeof r.ratio === "number" ? r.ratio : 0.5,
    };
    return tidy(layout);
};
`;export{e as default};