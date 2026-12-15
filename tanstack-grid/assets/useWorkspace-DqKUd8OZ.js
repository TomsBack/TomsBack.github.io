var e=`// Layout state with the browser history, the URL and the autosaved session around it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AtlasLink, AtlasModule, AtlasNotice, AtlasWorkspace } from "../contract";
import { createEventBus } from "./events";
import type { AtlasLanguage } from "./language";
import {
    activate,
    type AtlasLayout,
    EMPTY_LAYOUT,
    focusedView,
    type ModuleState,
    openLink,
    type OpenOptions,
    paneOf,
    sanitizeLayout,
    setViewState,
} from "./model";
import { rememberLink } from "./recent";
import { readLayout, saveLayout, SESSION } from "./store";
import { readUrlView, writeUrlView } from "./url";

interface HistoryEntry {
    readonly index: number;
    readonly viewId: string;
    readonly link: AtlasLink;
}

const historyEntry = (): HistoryEntry | null =>
    (globalThis.history.state as { atlas?: HistoryEntry } | null)?.atlas ?? null;

const START: AtlasLink = { module: "home" };
const AUTOSAVE_MS = 400;

export interface WorkspaceControl {
    /** Null until the saved session has been read. */
    readonly layout: AtlasLayout | null;
    /** Replaces the layout (tab moves, splits); \`navigate\` marks it as a step for Back. */
    readonly update: (change: (layout: AtlasLayout) => AtlasLayout, navigate?: boolean) => void;
    readonly navigate: (link: AtlasLink, options?: OpenOptions) => void;
    readonly activateView: (viewId: string) => void;
    readonly setState: (viewId: string, state: ModuleState) => void;
    readonly replaceLayout: (layout: AtlasLayout) => void;
    readonly canBack: boolean;
    readonly canForward: boolean;
    readonly workspace: AtlasWorkspace;
    readonly bus: ReturnType<typeof createEventBus>;
    readonly savedAt: number | null;
}

export function useWorkspace(
    modules: readonly AtlasModule[],
    language: AtlasLanguage,
    dark: boolean,
    notify: (notice: AtlasNotice) => void,
): WorkspaceControl {
    const known = useMemo(() => new Set(modules.map((m) => m.id)), [modules]);
    const urlKeysOf = useMemo(
        () => new Map(modules.map((m) => [m.id, m.urlKeys ?? []] as const)),
        [modules],
    );
    const [layout, setLayout] = useState<AtlasLayout | null>(null);
    const layoutRef = useRef<AtlasLayout | null>(null);
    const [steps, setSteps] = useState({ index: 0, length: 1 });
    const [savedAt, setSavedAt] = useState<number | null>(null);
    const [bus] = useState(createEventBus);

    const commit = useCallback((next: AtlasLayout) => {
        layoutRef.current = next;
        setLayout(next);
    }, []);

    /** The URL for the focused view, plus the second pane's module while split. */
    const urlFor = useCallback(
        (next: AtlasLayout): string => {
            const view = focusedView(next);
            const other = next.panes.length > 1 ? next.panes[next.focus === 0 ? 1 : 0] : null;
            const split = other?.active ? next.views[other.active]?.module : undefined;
            const search = writeUrlView(
                globalThis.location.search,
                view
                    ? {
                          link: { module: view.module, params: view.params },
                          state: view.state,
                          split,
                      }
                    : null,
                view ? urlKeysOf.get(view.module) : [],
            );
            return \`\${globalThis.location.pathname}\${search}\`;
        },
        [urlKeysOf],
    );

    const push = useCallback(
        (next: AtlasLayout) => {
            const view = focusedView(next);
            if (!view) {
                globalThis.history.replaceState(globalThis.history.state, "", urlFor(next));
                return;
            }
            const current = historyEntry();
            const link = { module: view.module, params: view.params };
            if (
                current?.viewId === view.id &&
                JSON.stringify(current.link) === JSON.stringify(link)
            ) {
                globalThis.history.replaceState(globalThis.history.state, "", urlFor(next));
                return;
            }
            const index = (current?.index ?? 0) + 1;
            const entry: HistoryEntry = { index, viewId: view.id, link };
            globalThis.history.pushState({ atlas: entry }, "", urlFor(next));
            setSteps({ index, length: index + 1 });
        },
        [urlFor],
    );

    // First layout: the saved session, then the URL's view on top of it.
    useEffect(() => {
        let cancelled = false;
        const fromUrl = readUrlView(globalThis.location.search);
        const start = async () => {
            const saved = await readLayout(SESSION).catch(() => undefined);
            if (cancelled) return;
            let next = sanitizeLayout(saved?.layout, known) ?? EMPTY_LAYOUT;
            const link = fromUrl && known.has(fromUrl.link.module) ? fromUrl.link : null;
            if (link) {
                let id: string;
                [next, id] = openLink(next, link);
                if (Object.keys(fromUrl!.state).length > 0) {
                    const view = next.views[id];
                    next = setViewState(next, id, { ...view.state, ...fromUrl!.state });
                }
                if (fromUrl!.split && known.has(fromUrl!.split) && next.panes.length < 2) {
                    [next] = openLink(next, { module: fromUrl!.split }, { pane: 1 });
                    next = activate(next, id);
                }
            } else if (!focusedView(next) && known.has(START.module)) {
                [next] = openLink(next, START);
            }
            commit(next);
            const view = focusedView(next);
            // A reload keeps its place in the history.
            const index = historyEntry()?.index ?? 0;
            const entry: HistoryEntry | null = view
                ? { index, viewId: view.id, link: { module: view.module, params: view.params } }
                : null;
            globalThis.history.replaceState({ atlas: entry }, "", urlFor(next));
            setSteps({ index, length: index + 1 });
        };
        void start();
        return () => {
            cancelled = true;
        };
        // Mount only: the URL and the session are read once.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Back and Forward, in the browser or the shell's buttons.
    useEffect(() => {
        const onPop = (e: PopStateEvent) => {
            const entry = (e.state as { atlas?: HistoryEntry } | null)?.atlas;
            const current = layoutRef.current;
            if (!entry || !current) return;
            let next: AtlasLayout;
            if (
                entry.viewId in current.views &&
                current.views[entry.viewId].module === entry.link.module
            ) {
                next = activate(current, entry.viewId);
                const view = next.views[entry.viewId];
                if (
                    JSON.stringify(view.params ?? null) !==
                    JSON.stringify(entry.link.params ?? null)
                ) {
                    next = {
                        ...next,
                        views: { ...next.views, [view.id]: { ...view, params: entry.link.params } },
                    };
                }
            } else {
                [next] = openLink(current, entry.link);
            }
            commit(next);
            setSteps((s) => ({ index: entry.index, length: Math.max(s.length, entry.index + 1) }));
        };
        globalThis.addEventListener("popstate", onPop);
        return () => globalThis.removeEventListener("popstate", onPop);
    }, [commit]);

    // Autosave: the whole layout, module state included, a moment after the last change.
    useEffect(() => {
        if (!layout) return;
        const timer = setTimeout(() => {
            saveLayout(SESSION, layout)
                .then(() => setSavedAt(Date.now()))
                .catch(() => {});
        }, AUTOSAVE_MS);
        return () => clearTimeout(timer);
    }, [layout]);

    const update = useCallback(
        (change: (layout: AtlasLayout) => AtlasLayout, navigate = false) => {
            const current = layoutRef.current;
            if (!current) return;
            const next = change(current);
            if (next === current) return;
            commit(next);
            if (navigate) push(next);
            else globalThis.history.replaceState(globalThis.history.state, "", urlFor(next));
        },
        [commit, push, urlFor],
    );

    const navigate = useCallback(
        (link: AtlasLink, options?: OpenOptions) => {
            if (!known.has(link.module)) return;
            update((l) => openLink(l, link, options)[0], true);
            if (link.params) rememberLink(link);
        },
        [known, update],
    );

    const activateView = useCallback(
        (viewId: string) => update((l) => activate(l, viewId), true),
        [update],
    );

    const setState = useCallback(
        (viewId: string, state: ModuleState) => {
            const current = layoutRef.current;
            if (!current || paneOf(current, viewId) < 0) return;
            const next = setViewState(current, viewId, state);
            commit(next);
            const view = focusedView(next);
            if (view?.id === viewId && (urlKeysOf.get(view.module)?.length ?? 0) > 0) {
                globalThis.history.replaceState(globalThis.history.state, "", urlFor(next));
            }
        },
        [commit, urlFor, urlKeysOf],
    );

    const replaceLayout = useCallback(
        (next: AtlasLayout) => {
            const clean = sanitizeLayout(next, known);
            if (clean) update(() => clean, true);
        },
        [known, update],
    );

    const navigateRef = useRef(navigate);
    const notifyRef = useRef(notify);
    useEffect(() => {
        navigateRef.current = navigate;
        notifyRef.current = notify;
    });

    // One object per language and theme; its functions never change.
    const workspace = useMemo<AtlasWorkspace>(
        () => ({
            open: (link) => navigateRef.current(link),
            notify: (notice) => notifyRef.current(notice),
            publish: (event) => bus.publish(event),
            subscribe: (type, handler) =>
                bus.subscribe(type, handler as Parameters<typeof bus.subscribe>[1]),
            language,
            dark,
        }),
        [bus, language, dark],
    );

    return {
        layout,
        update,
        navigate,
        activateView,
        setState,
        replaceLayout,
        canBack: steps.index > 0,
        canForward: steps.index < steps.length - 1,
        workspace,
        bus,
        savedAt,
    };
}
`;export{e as default};