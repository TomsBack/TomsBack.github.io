var e=`// Saved workspaces in IndexedDB: the last session and named layouts, each a whole \`AtlasLayout\`.
import type { AtlasLayout } from "./model";

const DB = "meridian-atlas";
const STORE = "layouts";
/** The session restored on the next visit; never listed as a named layout. */
export const SESSION = "\\u0000session";

export interface SavedLayout {
    readonly name: string;
    readonly layout: AtlasLayout;
    readonly savedAt: number;
}

let opening: Promise<IDBDatabase> | null = null;

const open = (): Promise<IDBDatabase> => {
    opening ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DB, 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore(STORE, { keyPath: "name" });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB unavailable"));
    });
    opening.catch(() => {
        opening = null;
    });
    return opening;
};

const run = async <R>(
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore) => IDBRequest<R>,
): Promise<R> => {
    const db = await open();
    return new Promise<R>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error ?? new Error("Save failed"));
        tx.onabort = () => reject(tx.error ?? new Error("Save aborted"));
    });
};

export const saveLayout = (name: string, layout: AtlasLayout): Promise<unknown> =>
    run("readwrite", (s) => s.put({ name, layout, savedAt: Date.now() } satisfies SavedLayout));

export const readLayout = async (name: string): Promise<SavedLayout | undefined> =>
    (await run("readonly", (s) => s.get(name))) as SavedLayout | undefined;

export const deleteLayout = (name: string): Promise<unknown> =>
    run("readwrite", (s) => s.delete(name));

/** Named layouts, newest first. */
export const listLayouts = async (): Promise<SavedLayout[]> => {
    const all = (await run("readonly", (s) => s.getAll())) as SavedLayout[];
    return all.filter((l) => l.name !== SESSION).sort((a, b) => b.savedAt - a.savedAt);
};
`;export{e as default};