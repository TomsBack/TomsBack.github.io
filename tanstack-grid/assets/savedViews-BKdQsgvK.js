var e=`import { encodeView, decodeView, type View } from "./urlView";

export interface SavedView {
    name: string;
    /** \`encodeView\` text: only what differs from the default. */
    view: string;
}

const keyOf = (actorId: string) => \`admin-crud.views.\${actorId}\`;

export const loadViews = (actorId: string): SavedView[] => {
    try {
        const raw = globalThis.localStorage?.getItem(keyOf(actorId));
        const parsed = raw ? (JSON.parse(raw) as SavedView[]) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const store = (actorId: string, views: SavedView[]) => {
    try {
        globalThis.localStorage?.setItem(keyOf(actorId), JSON.stringify(views));
    } catch {
        // Private mode or a full quota: the view lives until the page closes.
    }
};

/** Saves \`view\` under \`name\`, replacing a view of the same name. */
export const saveView = (actorId: string, name: string, view: View): SavedView[] => {
    const next = [
        ...loadViews(actorId).filter((v) => v.name !== name),
        { name, view: encodeView(view) ?? "{}" },
    ];
    store(actorId, next);
    return next;
};

export const deleteView = (actorId: string, name: string): SavedView[] => {
    const next = loadViews(actorId).filter((v) => v.name !== name);
    store(actorId, next);
    return next;
};

export const viewOf = (saved: SavedView): View => decodeView(saved.view);
`;export{e as default};