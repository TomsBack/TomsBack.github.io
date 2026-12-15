var e=`import {
    HOME_ID,
    isFolder,
    kindOfName,
    newId,
    sumSizes,
    TRASH_ID,
    type FileIndex,
    type FileItem,
} from "./files";

/** What to do with an item whose name the target folder already has. */
export type ConflictChoice = "replace" | "keep" | "skip";

/** Copies the folders from the root down to \`folderId\`, with \`change\` applied to its children. */
const updateFolder = (
    root: FileItem,
    index: FileIndex,
    folderId: string,
    change: (children: FileItem[]) => FileItem[],
): FileItem => {
    const ids = [root.id, ...index.pathTo(folderId).map((f) => f.id)];
    const rebuild = (folder: FileItem, depth: number): FileItem => {
        const children =
            depth === ids.length - 1
                ? change(folder.children ?? [])
                : (folder.children ?? []).map((c) =>
                      c.id === ids[depth + 1] ? rebuild(c, depth + 1) : c,
                  );
        return { ...folder, children, size: sumSizes(children) };
    };
    return rebuild(root, 0);
};

/** \`name\`, or \`name (2)\`, \`name (3)\`... when a sibling has it. */
export const freeName = (siblings: readonly FileItem[], name: string, except?: string): string =>
    freeIn(new Set(siblings.filter((s) => s.id !== except).map((s) => s.name.toLowerCase())), name);

/** \`name\` or the first free \`name (n)\` among lower-cased \`taken\` names. */
const freeIn = (taken: ReadonlySet<string>, name: string): string => {
    if (!taken.has(name.toLowerCase())) return name;
    const dot = name.lastIndexOf(".");
    const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    for (let n = 2; ; n++) {
        const candidate = \`\${stem} (\${n})\${ext}\`;
        if (!taken.has(candidate.toLowerCase())) return candidate;
    }
};

/** Names of \`items\` the folder already holds, other than the items themselves. */
export const conflictsIn = (
    index: FileIndex,
    folderId: string,
    items: readonly FileItem[],
): string[] => {
    const folder = index.get(folderId);
    const own = new Set(items.map((i) => i.id));
    const taken = new Set(
        (folder?.children ?? []).filter((c) => !own.has(c.id)).map((c) => c.name.toLowerCase()),
    );
    return items.filter((i) => taken.has(i.name.toLowerCase())).map((i) => i.name);
};

/** Puts \`incoming\` into the folder, settling name clashes by \`choice\`. */
const place = (
    root: FileItem,
    index: FileIndex,
    folderId: string,
    incoming: readonly FileItem[],
    choice: ConflictChoice,
): FileItem =>
    updateFolder(root, index, folderId, (children) => {
        const clashes = new Set(incoming.map((i) => i.name.toLowerCase()));
        const out =
            choice === "replace"
                ? children.filter((c) => !clashes.has(c.name.toLowerCase()))
                : [...children];
        // One set of names, so 8,000 items land in one pass.
        const names = new Set(out.map((c) => c.name.toLowerCase()));
        for (const item of incoming) {
            let name = item.name;
            if (names.has(name.toLowerCase())) {
                if (choice === "skip") continue;
                name = freeIn(names, name);
            }
            names.add(name.toLowerCase());
            out.push(name === item.name ? item : { ...item, name });
        }
        return out;
    });

export const addItems = (
    root: FileItem,
    index: FileIndex,
    folderId: string,
    items: readonly FileItem[],
    choice: ConflictChoice = "keep",
): FileItem => place(root, index, folderId, items, choice);

export const renameItem = (
    root: FileItem,
    index: FileIndex,
    id: string,
    name: string,
): FileItem => {
    const parent = index.parentOf(id);
    if (!parent) return root;
    return updateFolder(root, index, parent.id, (children) =>
        children.map((c) =>
            c.id === id
                ? {
                      ...c,
                      name,
                      kind: isFolder(c) ? "folder" : kindOfName(name),
                      modified: new Date(),
                  }
                : c,
        ),
    );
};

/** Replaces fields of one item, such as its tags, star or comment. */
export const updateItem = (
    root: FileItem,
    index: FileIndex,
    id: string,
    patch: Partial<FileItem>,
): FileItem => {
    const parent = index.parentOf(id);
    if (!parent) return root;
    return updateFolder(root, index, parent.id, (children) =>
        children.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
};

const byParent = (index: FileIndex, ids: readonly string[]): Map<string, Set<string>> => {
    const groups = new Map<string, Set<string>>();
    for (const id of ids) {
        const parent = index.parentOf(id);
        if (!parent) continue;
        let group = groups.get(parent.id);
        if (!group) groups.set(parent.id, (group = new Set()));
        group.add(id);
    }
    return groups;
};

/** Removes the items for good. */
export const deleteItems = (root: FileItem, index: FileIndex, ids: readonly string[]): FileItem => {
    let next = root;
    for (const [parentId, doomed] of byParent(index, ids))
        next = updateFolder(next, index, parentId, (children) =>
            children.filter((c) => !doomed.has(c.id)),
        );
    return next;
};

/** Why the items cannot go into the target, or null when they can. */
export const moveBlocker = (
    index: FileIndex,
    ids: readonly string[],
    targetId: string,
): string | null => {
    const target = index.get(targetId);
    if (!target || !isFolder(target) || ids.length === 0) return "Not a folder";
    const path = new Set(index.pathTo(targetId).map((f) => f.id));
    if (ids.some((id) => path.has(id))) return "Folder inside itself";
    if (ids.every((id) => index.parentOf(id)?.id === targetId)) return "Already there";
    return null;
};

export const canMove = (index: FileIndex, ids: readonly string[], targetId: string): boolean =>
    moveBlocker(index, ids, targetId) === null;

export const moveItems = (
    root: FileItem,
    index: FileIndex,
    ids: readonly string[],
    targetId: string,
    choice: ConflictChoice = "keep",
): FileItem => {
    if (!canMove(index, ids, targetId)) return root;
    // Items already in the target stay put.
    const moving = ids
        .filter((id) => index.parentOf(id)?.id !== targetId)
        .map((id) => index.get(id)!)
        .map((item) => (targetId === TRASH_ID ? item : { ...item, trashedFrom: undefined }));
    const next = deleteItems(
        root,
        index,
        moving.map((m) => m.id),
    );
    // Folders above the target kept their ids, so the old index still finds its path.
    return place(next, index, targetId, moving, choice);
};

/** A deep copy with new ids. */
export const cloneItem = (item: FileItem): FileItem => {
    const now = new Date();
    return {
        ...item,
        id: newId(),
        created: now,
        trashedFrom: undefined,
        children: item.children?.map(cloneItem),
    };
};

export const copyItems = (
    root: FileItem,
    index: FileIndex,
    ids: readonly string[],
    targetId: string,
    choice: ConflictChoice = "keep",
): FileItem => {
    const target = index.get(targetId);
    if (!target || !isFolder(target)) return root;
    const path = new Set(index.pathTo(targetId).map((f) => f.id));
    if (ids.some((id) => path.has(id))) return root;
    const copies = ids
        .map((id) => index.get(id))
        .filter((i) => i !== undefined)
        .map(cloneItem);
    return place(root, index, targetId, copies, choice);
};

/** Copies next to their originals, named "name (2)". */
export const duplicateItems = (
    root: FileItem,
    index: FileIndex,
    ids: readonly string[],
): FileItem => {
    let next = root;
    for (const [parentId, group] of byParent(index, ids)) {
        const copies = [...group].map((id) => cloneItem(index.get(id)!));
        next = place(next, index, parentId, copies, "keep");
    }
    return next;
};

/** Moves the items to the Trash, remembering where they were. */
export const trashItems = (root: FileItem, index: FileIndex, ids: readonly string[]): FileItem => {
    const items = ids
        .filter((id) => index.parentOf(id) && index.parentOf(id)!.id !== TRASH_ID)
        .map((id) => ({ ...index.get(id)!, trashedFrom: index.parentOf(id)!.id }));
    if (items.length === 0) return root;
    const next = deleteItems(
        root,
        index,
        items.map((i) => i.id),
    );
    return place(next, index, TRASH_ID, items, "keep");
};

/** Puts Trash items back where they were, or in Home when that folder is gone. */
export const restoreItems = (
    root: FileItem,
    index: FileIndex,
    ids: readonly string[],
): FileItem => {
    const byTarget = new Map<string, FileItem[]>();
    for (const id of ids) {
        const item = index.get(id);
        if (!item || index.parentOf(id)?.id !== TRASH_ID) continue;
        const from = item.trashedFrom;
        const target =
            from && index.get(from) && !index.pathTo(from).some((f) => f.id === TRASH_ID)
                ? from
                : HOME_ID;
        const group = byTarget.get(target) ?? [];
        group.push({ ...item, trashedFrom: undefined });
        byTarget.set(target, group);
    }
    let next = deleteItems(root, index, ids);
    for (const [target, items] of byTarget) next = place(next, index, target, items, "keep");
    return next;
};
`;export{e as default};