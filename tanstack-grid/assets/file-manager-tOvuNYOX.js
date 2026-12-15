var e=`import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ContentCutIcon from "@mui/icons-material/ContentCut";
import ContentPasteIcon from "@mui/icons-material/ContentPaste";
import CreateNewFolderIcon from "@mui/icons-material/CreateNewFolder";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import DeleteIcon from "@mui/icons-material/Delete";
import DriveFileRenameOutlineIcon from "@mui/icons-material/DriveFileRenameOutline";
import EditIcon from "@mui/icons-material/Edit";
import FileCopyIcon from "@mui/icons-material/FileCopy";
import FolderOffIcon from "@mui/icons-material/FolderOff";
import GridViewIcon from "@mui/icons-material/GridView";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import NoteAddIcon from "@mui/icons-material/NoteAdd";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RedoIcon from "@mui/icons-material/Redo";
import RestoreFromTrashIcon from "@mui/icons-material/RestoreFromTrash";
import SearchIcon from "@mui/icons-material/Search";
import StarIcon from "@mui/icons-material/Star";
import UndoIcon from "@mui/icons-material/Undo";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import ViewListIcon from "@mui/icons-material/ViewList";
import {
    Box,
    Breadcrumbs,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControlLabel,
    IconButton,
    InputAdornment,
    Link,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    Snackbar,
    Stack,
    Switch,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import {
    useCallback,
    useDeferredValue,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ComponentType,
    type DragEvent,
    type JSX,
    type PointerEvent as ReactPointerEvent,
} from "react";

import {
    Grid,
    loadColumnChooser,
    readPersistedState,
    useGridApiRef,
    type ColumnChooserProps,
    type GridCellParams,
    type GridExternalRowDropParams,
    type GridGetContextMenuItems,
    type GridCellMenuItemId,
    type GridMenuItem,
    type GridRow,
    type GridRowDropParams,
    type GridState,
    type OnCellEditCommit,
    type PersistenceConfig,
} from "../../../index";
import { DetailsPanel, type SaveProperty } from "./detailsPanel";
import { ConflictDialog, DeleteDialog, PreviewDialog, type ConflictAsk } from "./dialogs";
import { fileColumns, HIDDEN_COLUMNS, type ColumnHost } from "./fileColumns";
import {
    addItems,
    canMove,
    conflictsIn,
    copyItems,
    deleteItems,
    duplicateItems,
    freeName,
    moveBlocker,
    moveItems,
    renameItem,
    restoreItems,
    trashItems,
    updateItem,
    type ConflictChoice,
} from "./fileOps";
import {
    blankItem,
    DAY,
    foldersBottomUp,
    formatBytes,
    HOME_ID,
    indexDrive,
    isFolder,
    isTextKind,
    isUp,
    kindOfName,
    makeBigDrive,
    makeDrive,
    pathText,
    startOfDay,
    sumSizes,
    TRASH_ID,
    UP_ID,
    type FileIndex,
    type FileItem,
    type FileKind,
} from "./files";
import { FolderTree, isView, RECENT_ID, STARRED_ID } from "./folderTree";
import { IconView } from "./iconView";
import { fileText } from "./preview";
import { useUpText } from "./upText";
import "./fileManager.css";

type Selection = GridState["rowSelection"];
type Sorting = GridState["sorting"];
type View = "details" | "icons";
type TypeFilter = "all" | "folders" | "images" | "documents" | "media" | "code" | "archives";
type DateFilter = "any" | "today" | "week" | "month" | "year";

// The custom theme: teal accents and grid colors, light and dark.
const PRIMARY = { light: "#00796b", dark: "#4db6ac" } as const;
const GRID_COLORS = {
    light: { frame: "#80cbc4", headDivider: "#b2dfdb", sortedBg: "rgba(0, 121, 107, 0.05)" },
    dark: { frame: "#26a69a", headDivider: "#00695c", sortedBg: "rgba(77, 182, 172, 0.08)" },
} as const;

const GRID_HEIGHT = 560;
const ROW_DRAG_TYPE = "application/x-tanstack-grid-rows";
const PERSIST: PersistenceConfig = {
    key: "tg-demo-file-manager",
    include: ["sorting", "columnVisibility", "columnSizing", "columnOrder"],
};
const UI_KEY = "tg-demo-file-manager-ui";
const HISTORY_LIMIT = 50;
const RENAME_DELAY_MS = 500;
const TYPE_AHEAD_MS = 800;
const RECENT_COUNT = 50;
const SIZE_CHUNK = 250;

const emptyOverlay = (text: string) => () => (
    <Stack sx={{ alignItems: "center", gap: 1, color: "text.secondary" }}>
        <FolderOffIcon fontSize="large" />
        <Typography variant="body2">{text}</Typography>
    </Stack>
);
const FOLDER_SLOTS = { noRowsOverlay: emptyOverlay("Empty folder") };
const TRASH_SLOTS = { noRowsOverlay: emptyOverlay("Trash empty") };
const LIST_FEATURES = {
    toolbar: false,
    pagination: false,
    selectionColumn: false,
    grouping: false,
    groupingZone: false,
    columnFilters: false,
} as const;
const PROPERTY_COLUMNS = new Set(["tags", "starred", "comment"]);

const TYPE_FILTERS: Record<TypeFilter, { label: string; kinds?: FileKind[] }> = {
    all: { label: "All types" },
    folders: { label: "Folders", kinds: ["folder"] },
    images: { label: "Images", kinds: ["image"] },
    documents: { label: "Documents", kinds: ["document", "spreadsheet", "pdf", "text"] },
    media: { label: "Audio and video", kinds: ["audio", "video"] },
    code: { label: "Code", kinds: ["code"] },
    archives: { label: "Archives", kinds: ["archive"] },
};
const DATE_FILTERS: Record<DateFilter, string> = {
    any: "Any date",
    today: "Today",
    week: "This week",
    month: "This month",
    year: "This year",
};

/** The first moment of the range, or 0 for any date. */
const dateFloor = (filter: DateFilter, now = Date.now()): number => {
    const today = startOfDay(now);
    const d = new Date(today);
    if (filter === "today") return today;
    if (filter === "week") return today - ((d.getDay() + 6) % 7) * DAY;
    if (filter === "month") return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    if (filter === "year") return new Date(d.getFullYear(), 0, 1).getTime();
    return 0;
};

const TEMPLATES: { label: string; name: string; text?: string }[] = [
    { label: "Text file", name: "New text.txt", text: "" },
    { label: "Markdown", name: "New note.md", text: "# New note\\n" },
    { label: "JSON", name: "new.json", text: "{\\n}\\n" },
    { label: "Spreadsheet", name: "New sheet.xlsx" },
    { label: "Document", name: "New document.docx" },
];

interface Step {
    root: FileItem;
    label: string;
}
interface Drive {
    root: FileItem;
    past: Step[];
    future: Step[];
}
interface Clip {
    ids: string[];
    cut: boolean;
}
interface Notice {
    message: string;
    undo?: boolean;
}
interface Ui {
    loc: string;
    view: View;
    panel: number;
    big: boolean;
    /** The ".." row first in every folder below Home and Trash, like the classic explorer. */
    upRow: boolean;
}

const readUi = (): Ui => {
    const fallback: Ui = { loc: HOME_ID, view: "details", panel: 280, big: false, upRow: true };
    try {
        return { ...fallback, ...JSON.parse(localStorage.getItem(UI_KEY) ?? "{}") };
    } catch {
        return fallback;
    }
};

const countText = (items: readonly { name: string }[]): string =>
    items.length === 1 ? items[0].name : \`\${items.length.toLocaleString()} items\`;

const isTextTarget = (el: EventTarget | null): boolean =>
    el instanceof Element &&
    el.closest("input, textarea, [contenteditable='true'], [role='dialog'], [role='menu']") !==
        null;

const itemId = (item: FileItem) => item.id;
const INITIAL_SORT: Sorting = [{ id: "name", desc: false }];

/** Items from desktop files: name, size, type and date; images, audio, video and PDFs get a URL. */
const fromFiles = (files: readonly File[]): Promise<FileItem[]> =>
    Promise.all(
        files.map(async (file) => {
            const kind = kindOfName(file.name);
            const item: FileItem = {
                ...blankItem(file.name, kind),
                size: file.size,
                modified: new Date(file.lastModified),
            };
            if (kind === "image" || kind === "audio" || kind === "video" || kind === "pdf")
                item.url = URL.createObjectURL(file);
            else if (isTextKind(kind) && file.size < 1_000_000) item.text = await file.text();
            return item;
        }),
    );

/** Fills folder sizes still unknown, children first. */
const fixSizes = (root: FileItem) => {
    for (const folder of foldersBottomUp(root))
        if (!Number.isFinite(folder.size)) folder.size = sumSizes(folder.children ?? []);
};

function FileManager(): JSX.Element {
    const [ui, setUi] = useState(readUi);
    const [drive, setDrive] = useState<Drive>(() => ({
        root: ui.big ? makeBigDrive() : makeDrive(),
        past: [],
        future: [],
    }));
    const root = drive.root;
    const index = useMemo(() => indexDrive(root), [root]);
    const loc = isView(ui.loc) || index.get(ui.loc) ? ui.loc : HOME_ID;
    const [nav, setNav] = useState<{ back: string[]; forward: string[] }>({
        back: [],
        forward: [],
    });
    const [selection, setSelection] = useState<Selection>({});
    const [sorting, setSorting] = useState<Sorting>(
        () => readPersistedState(PERSIST).sorting ?? INITIAL_SORT,
    );
    const [search, setSearch] = useState("");
    const [everywhere, setEverywhere] = useState(false);
    const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
    const [dateFilter, setDateFilter] = useState<DateFilter>("any");
    const [clip, setClip] = useState<Clip | null>(null);
    const [notice, setNotice] = useState<Notice | null>(null);
    const [conflict, setConflict] = useState<ConflictAsk | null>(null);
    const [doomed, setDoomed] = useState<FileItem[] | null>(null);
    const [previewId, setPreviewId] = useState<string | null>(null);
    const [menu, setMenu] = useState<{ x: number; y: number; item: FileItem | null } | null>(null);
    const [newMenu, setNewMenu] = useState<HTMLElement | null>(null);
    const [chooser, setChooser] = useState<{
        anchor: HTMLElement;
        Chooser: ComponentType<ColumnChooserProps<FileItem>>;
    } | null>(null);
    const [pathDraft, setPathDraft] = useState<string | null>(null);
    const [pathError, setPathError] = useState("");
    const [dropCrumb, setDropCrumb] = useState<string | null>(null);
    const [renameAsk, setRenameAsk] = useState<{
        item: FileItem;
        name: string;
        error: string | null;
    } | null>(null);
    const [sizesPending, setSizesPending] = useState(false);
    const [, setSizesDone] = useState(0);
    const listApi = useGridApiRef<FileItem>();
    const upText = useUpText();

    useEffect(() => {
        localStorage.setItem(UI_KEY, JSON.stringify(ui));
    }, [ui]);

    // Where the list shows: a folder, or Home for the Recent and Starred views.
    const folder = isView(loc) ? undefined : index.get(loc);
    const pasteTarget = folder && loc !== TRASH_ID ? folder.id : HOME_ID;
    const query = useDeferredValue(search.trim().toLowerCase());
    const base = useMemo((): readonly FileItem[] => {
        if (loc === RECENT_ID)
            return index
                .all()
                .filter((i) => !isFolder(i))
                .sort((a, b) => +b.modified - +a.modified)
                .slice(0, RECENT_COUNT);
        if (loc === STARRED_ID) return index.all().filter((i) => i.starred);
        return folder?.children ?? [];
    }, [index, loc, folder]);
    const listing = useMemo(() => {
        let items = base;
        if (query) {
            const pool = everywhere ? index.all() : base;
            items = pool.filter((i) => i.name.toLowerCase().includes(query));
        }
        const kinds = TYPE_FILTERS[typeFilter].kinds;
        const floor = dateFloor(dateFilter);
        if (!kinds && !floor) return items as FileItem[];
        return items.filter(
            (i) => (!kinds || kinds.includes(i.kind)) && (!floor || +i.modified >= floor),
        );
    }, [base, query, everywhere, index, typeFilter, dateFilter]);
    const flat = isView(loc) || loc === TRASH_ID || (!!query && everywhere);
    // ".." opens the parent: a \`pinnedRows\` row, so sorting, search and Ctrl+A leave it alone.
    const upParent =
        ui.upRow && folder && !(query && everywhere) ? index.parentOf(folder.id) : undefined;
    const upItem = useMemo(
        (): FileItem | undefined =>
            upParent && {
                ...blankItem("..", "folder"),
                id: UP_ID,
                owner: "",
                children: undefined,
                upTo: upParent.name,
            },
        [upParent],
    );
    const pinnedRows = useMemo(() => (upItem ? { top: [upItem] } : undefined), [upItem]);
    const selected = useMemo(() => listing.filter((i) => selection[i.id]), [listing, selection]);
    const cutIds = useMemo(() => new Set(clip?.cut ? clip.ids : []), [clip]);

    // Handlers read the latest state here, so columns and callbacks stay put.
    const live = useRef({ root, index, listing, selected, selection, loc, clip, nav, pasteTarget });
    useLayoutEffect(() => {
        live.current = { root, index, listing, selected, selection, loc, clip, nav, pasteTarget };
    });

    const say = useCallback((message: string, undo = false) => setNotice({ message, undo }), []);

    /** Applies a change as one undo step and says what happened. */
    const apply = useCallback(
        (label: string, update: (root: FileItem, index: FileIndex) => FileItem) => {
            const { root: before, index: beforeIndex } = live.current;
            const after = update(before, beforeIndex);
            if (after === before) return false;
            setDrive((d) => ({
                root: after,
                past: [...d.past.slice(-HISTORY_LIMIT + 1), { root: d.root, label }],
                future: [],
            }));
            say(label, true);
            return true;
        },
        [say],
    );

    const undo = useCallback(() => {
        setDrive((d) => {
            const step = d.past.at(-1);
            if (!step) return d;
            say(\`Undone: \${step.label}\`);
            return {
                root: step.root,
                past: d.past.slice(0, -1),
                future: [...d.future, { root: d.root, label: step.label }],
            };
        });
    }, [say]);
    const redo = useCallback(() => {
        setDrive((d) => {
            const step = d.future.at(-1);
            if (!step) return d;
            say(\`Redone: \${step.label}\`);
            return {
                root: step.root,
                past: [...d.past, { root: d.root, label: step.label }],
                future: d.future.slice(0, -1),
            };
        });
    }, [say]);

    const go = useCallback((id: string, push = true) => {
        const { loc: from, nav } = live.current;
        if (id === from) return;
        if (push) setNav({ back: [...nav.back, from], forward: [] });
        setUi((u) => ({ ...u, loc: id }));
        setSelection({});
        setSearch("");
        setPathDraft(null);
    }, []);
    const back = useCallback(() => {
        const { loc: from, nav } = live.current;
        const to = nav.back.at(-1);
        if (!to) return;
        setNav({ back: nav.back.slice(0, -1), forward: [...nav.forward, from] });
        go(to, false);
    }, [go]);
    const forward = useCallback(() => {
        const { loc: from, nav } = live.current;
        const to = nav.forward.at(-1);
        if (!to) return;
        setNav({ back: [...nav.back, from], forward: nav.forward.slice(0, -1) });
        go(to, false);
    }, [go]);
    const parentOfLoc = isView(loc) ? HOME_ID : index.parentOf(loc)?.id;
    const up = useCallback(() => {
        const { loc: from, index } = live.current;
        const parent = isView(from) ? HOME_ID : index.parentOf(from)?.id;
        if (parent) go(parent);
    }, [go]);

    // Opening a folder from the keyboard focuses its first row.
    const focusFirst = useRef(false);
    useEffect(() => {
        if (!focusFirst.current) return;
        focusFirst.current = false;
        const first = listApi.current?.table.getRowModel().rows[0];
        if (first) listApi.current?.setCellFocus(first.id, "name");
    }, [loc, listApi]);

    const open = useCallback(
        (item: FileItem, fromKeyboard = false) => {
            if (isUp(item)) {
                focusFirst.current = fromKeyboard;
                up();
            } else if (isFolder(item)) {
                focusFirst.current = fromKeyboard;
                go(item.id);
            } else setPreviewId(item.id);
        },
        [go, up],
    );
    const openLocation = useCallback(
        (item: FileItem) => {
            const parent = live.current.index.parentOf(item.id);
            if (!parent) return;
            go(parent.id);
            setSelection({ [item.id]: true });
        },
        [go],
    );

    /** The selection when it holds \`id\`, else \`id\` alone. */
    const targetsOf = useCallback((id?: string): FileItem[] => {
        const { selected, index } = live.current;
        if (!id) return selected;
        return selected.some((i) => i.id === id) ? selected : [index.get(id)!].filter(Boolean);
    }, []);

    /** Runs \`run\` at once, or after the user picks how to settle name clashes. */
    const settle = useCallback(
        (folderId: string, items: readonly FileItem[], run: (choice: ConflictChoice) => void) => {
            const { index } = live.current;
            const names = conflictsIn(index, folderId, items);
            if (!names.length) run("keep");
            else setConflict({ names, folder: index.get(folderId)?.name ?? "", run });
        },
        [],
    );

    const canMoveInto = useCallback((ids: readonly string[], folderId: string) => {
        if (ids.some((id) => id === HOME_ID || id === TRASH_ID || isView(id))) return false;
        return canMove(live.current.index, ids, folderId);
    }, []);

    const moveTo = useCallback(
        (ids: string[], folderId: string) => {
            const { index } = live.current;
            const blocker = moveBlocker(index, ids, folderId);
            if (blocker) {
                say(blocker);
                return;
            }
            const items = ids.map((id) => index.get(id)!);
            const name = index.get(folderId)!.name;
            settle(folderId, items, (choice) => {
                const label =
                    folderId === TRASH_ID
                        ? \`Moved to Trash: \${countText(items)}\`
                        : \`Moved to \${name}: \${countText(items)}\`;
                apply(label, (r, i) =>
                    folderId === TRASH_ID
                        ? trashItems(r, i, ids)
                        : moveItems(r, i, ids, folderId, choice),
                );
                setSelection({});
            });
        },
        [apply, settle, say],
    );

    const copyTo = useCallback(
        (ids: string[], folderId: string) => {
            const { index } = live.current;
            const items = ids.map((id) => index.get(id)!).filter(Boolean);
            const target = index.get(folderId);
            if (!target || moveBlocker(index, ids, folderId) === "Folder inside itself") {
                say("Folder inside itself");
                return;
            }
            settle(folderId, items, (choice) =>
                apply(\`Copied to \${target.name}: \${countText(items)}\`, (r, i) =>
                    copyItems(r, i, ids, folderId, choice),
                ),
            );
        },
        [apply, settle, say],
    );

    const paste = useCallback(
        (folderId = live.current.pasteTarget) => {
            const { clip } = live.current;
            if (!clip) return;
            if (clip.cut) {
                moveTo(clip.ids, folderId);
                setClip(null);
            } else copyTo(clip.ids, folderId);
        },
        [moveTo, copyTo],
    );

    const toClip = useCallback(
        (items: FileItem[], cut: boolean) => {
            if (!items.length) return;
            setClip({ ids: items.map((i) => i.id), cut });
            say(\`\${cut ? "Cut" : "Copied"}: \${countText(items)}\`);
        },
        [say],
    );

    const trash = useCallback(
        (items: FileItem[]) => {
            if (!items.length) return;
            if (live.current.loc === TRASH_ID) {
                setDoomed(items);
                return;
            }
            const ids = items.map((i) => i.id);
            apply(\`Moved to Trash: \${countText(items)}\`, (r, i) => trashItems(r, i, ids));
            setSelection({});
        },
        [apply],
    );
    const deleteForever = useCallback(
        (items: readonly FileItem[]) => {
            const ids = items.map((i) => i.id);
            apply(\`Deleted: \${countText(items)}\`, (r, i) => deleteItems(r, i, ids));
            setSelection({});
        },
        [apply],
    );
    const restore = useCallback(
        (items: FileItem[]) => {
            const ids = items.map((i) => i.id);
            apply(\`Restored: \${countText(items)}\`, (r, i) => restoreItems(r, i, ids));
            setSelection({});
        },
        [apply],
    );
    const duplicate = useCallback(
        (items: FileItem[]) => {
            const ids = items.map((i) => i.id);
            if (ids.length)
                apply(\`Duplicated: \${countText(items)}\`, (r, i) => duplicateItems(r, i, ids));
        },
        [apply],
    );

    // Rename: F2, the menu, or a second click on a selected name.
    const renaming = useRef<string | null>(null);
    const renameTimer = useRef(0);
    const pressedSelected = useRef(false);
    const view = ui.view;
    const startRename = useCallback(
        (id: string) => {
            clearTimeout(renameTimer.current);
            const item = live.current.index.get(id);
            if (!item) return;
            if (live.current.loc === TRASH_ID) return;
            if (view === "icons") {
                setRenameAsk({ item, name: item.name, error: null });
                return;
            }
            renaming.current = id;
            listApi.current?.startCellEditMode({ id, field: "name" });
        },
        [listApi, view],
    );
    // A new item opens its name editor once its row is there.
    const renameNext = useRef<string | null>(null);
    useEffect(() => {
        const id = renameNext.current;
        if (!id || !listing.some((i) => i.id === id)) return;
        renameNext.current = null;
        setSelection({ [id]: true });
        requestAnimationFrame(() => startRename(id));
    }, [listing, startRename]);

    const create = useCallback(
        (name: string, kind: FileKind, text?: string) => {
            const { index, pasteTarget } = live.current;
            if (live.current.loc !== pasteTarget) go(pasteTarget);
            const siblings = index.get(pasteTarget)?.children ?? [];
            const item: FileItem = { ...blankItem(freeName(siblings, name), kind), text };
            apply(\`\${kind === "folder" ? "Folder" : "File"} created: \${item.name}\`, (r, i) =>
                addItems(r, i, pasteTarget, [item]),
            );
            renameNext.current = item.id;
        },
        [apply, go],
    );
    const newFolder = useCallback(() => create("New folder", "folder"), [create]);

    const addFiles = useCallback(
        (files: File[], folderId: string) => {
            if (!files.length || folderId === TRASH_ID || isView(folderId)) return;
            void fromFiles(files).then((items) => {
                const name = live.current.index.get(folderId)?.name ?? "";
                settle(folderId, items, (choice) =>
                    apply(\`Added to \${name}: \${countText(items)}\`, (r, i) =>
                        addItems(r, i, folderId, items, choice),
                    ),
                );
            });
        },
        [apply, settle],
    );

    // Background folder sizes on the big drive.
    useEffect(() => {
        if (!ui.big) return;
        const folders = foldersBottomUp(live.current.root);
        if (folders.every((f) => Number.isFinite(f.size))) return;
        setSizesPending(true);
        const started = performance.now();
        let at = 0;
        let timer = 0;
        const step = () => {
            const end = Math.min(folders.length, at + SIZE_CHUNK);
            for (; at < end; at++) {
                const f = folders[at];
                if (!Number.isFinite(f.size)) f.size = sumSizes(f.children ?? []);
            }
            if (at < folders.length) {
                timer = window.setTimeout(step, 0);
                return;
            }
            fixSizes(live.current.root);
            listApi.current?.rebuildRows();
            setSizesPending(false);
            setSizesDone((n) => n + 1);
            if (import.meta.env.DEV)
                console.debug(\`Folder sizes: \${Math.round(performance.now() - started)} ms\`);
        };
        timer = window.setTimeout(step, 0);
        return () => clearTimeout(timer);
    }, [ui.big, listApi]);

    const switchDrive = (big: boolean) => {
        setUi((u) => ({ ...u, big, loc: HOME_ID }));
        setDrive({ root: big ? makeBigDrive() : makeDrive(), past: [], future: [] });
        setSelection({});
        setClip(null);
        setNav({ back: [], forward: [] });
    };

    const nameError = useCallback((item: FileItem, value: string): string | null => {
        const name = value.trim();
        if (!name) return "Name needed";
        if (name.includes("/")) return "No / in names";
        const siblings = live.current.index.parentOf(item.id)?.children ?? [];
        return freeName(siblings, name, item.id) === name ? null : "Name taken";
    }, []);

    // Columns read these when they render, validate or are pressed.
    const host = useRef<ColumnHost>(null!);
    useLayoutEffect(() => {
        host.current = {
            renaming: () => renaming.current,
            nameError,
            locationOf: (item) => {
                if (item.trashedFrom) return pathText(live.current.index.pathTo(item.trashedFrom));
                const parent = live.current.index.parentOf(item.id);
                return parent ? pathText(live.current.index.pathTo(parent.id)) : "";
            },
            onNamePointerDown: (item, e) => {
                const { selected } = live.current;
                pressedSelected.current =
                    e.button === 0 &&
                    !e.ctrlKey &&
                    !e.metaKey &&
                    !e.shiftKey &&
                    selected.length === 1 &&
                    selected[0].id === item.id;
            },
            onNameClick: (item, e) => {
                clearTimeout(renameTimer.current);
                if (e.detail !== 1 || !pressedSelected.current) return;
                renameTimer.current = window.setTimeout(
                    () => startRename(item.id),
                    RENAME_DELAY_MS,
                );
            },
        };
    });
    useEffect(() => () => clearTimeout(renameTimer.current), []);

    // oxlint-disable-next-line react/refs -- the columns read it when cells render or validate
    const columns = useMemo(() => fileColumns(host, flat), [flat]);

    const onCommit = useCallback<OnCellEditCommit<FileItem>>(
        ({ rowId, columnId, value, row }) => {
            if (columnId === "name") {
                renaming.current = null;
                const name = String(value).trim();
                apply(\`Renamed: \${name}\`, (r, i) => renameItem(r, i, rowId, name));
            } else if (columnId === "starred") {
                apply(\`\${value ? "Starred" : "Unstarred"}: \${row.name}\`, (r, i) =>
                    updateItem(r, i, rowId, { starred: !!value }),
                );
            } else if (columnId === "tags" || columnId === "comment") {
                const label = columnId === "tags" ? "Tags saved" : "Comment saved";
                apply(\`\${label}: \${row.name}\`, (r, i) =>
                    updateItem(r, i, rowId, { [columnId]: String(value ?? "").trim() }),
                );
            }
        },
        [apply],
    );

    const saveProperty = useCallback<SaveProperty>(
        (item, field, value) => {
            void listApi.current
                ?.setCellValues([{ id: item.id, field, value }])
                .then((error) => error && say(error));
        },
        [listApi, say],
    );

    // Type-ahead: letters typed in quick succession jump to the next name that starts with them.
    const typed = useRef({ text: "", at: 0 });
    const typeAhead = useCallback(
        (key: string, fromId: string) => {
            const api = listApi.current;
            if (!api) return;
            const now = performance.now();
            const text = (now - typed.current.at < TYPE_AHEAD_MS ? typed.current.text : "") + key;
            typed.current = { text: text.toLowerCase(), at: now };
            const repeat = [...typed.current.text].every((c) => c === typed.current.text[0]);
            const needle = repeat ? typed.current.text[0] : typed.current.text;
            const rows = api.table.getRowModel().rows;
            const from = rows.findIndex((r) => r.id === fromId);
            const skip = repeat ? 1 : 0;
            for (let k = 0; k < rows.length; k++) {
                const row = rows[(from + skip + k + rows.length) % rows.length];
                if (row.original.name.toLowerCase().startsWith(needle)) {
                    setSelection({ [row.id]: true });
                    api.setCellFocus(row.id, "name");
                    return;
                }
            }
        },
        [listApi],
    );

    /** Keys of the manager; \`item\` is the focused row. True when handled. */
    const onKey = useCallback(
        (e: KeyboardEvent, item?: FileItem, field?: string): boolean => {
            const mod = e.ctrlKey || e.metaKey;
            const key = e.key.toLowerCase();
            const plain = !mod && !e.altKey && !e.shiftKey;
            if (e.altKey && !mod && e.key === "ArrowLeft") back();
            else if (e.altKey && !mod && e.key === "ArrowRight") forward();
            else if ((e.altKey && e.key === "ArrowUp") || (e.key === "Backspace" && plain)) {
                focusFirst.current = true;
                up();
            } else if (mod && !e.altKey && key === "z") (e.shiftKey ? redo : undo)();
            else if (mod && !e.altKey && key === "y") redo();
            else if (mod && e.shiftKey && key === "n") newFolder();
            else if (mod && !e.shiftKey && !e.altKey && key === "c")
                toClip(targetsOf(item?.id), false);
            else if (mod && !e.shiftKey && !e.altKey && key === "x")
                toClip(targetsOf(item?.id), true);
            else if (mod && !e.shiftKey && !e.altKey && key === "v") paste();
            else if (mod && !e.shiftKey && !e.altKey && key === "d") duplicate(targetsOf(item?.id));
            else if (e.key === "Delete" && !mod && !e.altKey) {
                const items = targetsOf(item?.id);
                if (e.shiftKey) setDoomed(items.length ? items : null);
                else trash(items);
            } else if (e.key === "F2" && plain) {
                const items = targetsOf(item?.id);
                if (items.length === 1) startRename(items[0].id);
            } else if (!item) return false;
            else if (e.key === "Enter" && plain && !PROPERTY_COLUMNS.has(field ?? ""))
                open(item, true);
            else if (e.key.length === 1 && e.key !== " " && !mod && !e.altKey) {
                if (PROPERTY_COLUMNS.has(field ?? "")) return false;
                typeAhead(e.key, item.id);
            } else return false;
            return true;
        },
        [
            back,
            forward,
            up,
            undo,
            redo,
            newFolder,
            toClip,
            targetsOf,
            paste,
            duplicate,
            trash,
            startRename,
            open,
            typeAhead,
        ],
    );

    const onCellKeyDown = useCallback(
        ({ row, field, cellMode }: GridCellParams<FileItem>, e: KeyboardEvent) => {
            // Keys typed in the name editor belong to it.
            if (cellMode !== "edit" && onKey(e, row, field)) e.preventDefault();
        },
        [onKey],
    );
    const onCellDoubleClick = useCallback(
        ({ row, field }: GridCellParams<FileItem>, e: MouseEvent) => {
            clearTimeout(renameTimer.current);
            if (PROPERTY_COLUMNS.has(field)) return;
            e.preventDefault();
            open(row);
        },
        [open],
    );

    const rowClassName = useCallback(
        (row: GridRow<FileItem>) => {
            const item = row.original;
            let name = isFolder(item) ? "fm-row-folder" : "";
            if (item.name.startsWith(".")) name += " fm-row-hidden";
            if (cutIds.has(item.id)) name += " fm-row-cut";
            return name;
        },
        [cutIds],
    );

    // Dragging rows: onto folder rows here, onto the tree, onto a breadcrumb, or out of the page.
    // A drop on ".." goes to the parent folder.
    const dropFolder = useCallback((id: string) => {
        const { loc, index } = live.current;
        return id === UP_ID ? (index.parentOf(loc)?.id ?? "") : id;
    }, []);
    const isValidRowDropTarget = useCallback(
        (dragged: GridRow<FileItem>[], target: GridRow<FileItem>) =>
            isFolder(target.original) &&
            canMoveInto(
                dragged.map((r) => r.id),
                dropFolder(target.id),
            ),
        [canMoveInto, dropFolder],
    );
    const onRowDrop = useCallback(
        ({ rowIds, targetId, position }: GridRowDropParams<FileItem>) => {
            if (position === "inside") moveTo(rowIds, dropFolder(targetId));
        },
        [moveTo, dropFolder],
    );
    const isValidExternalRowDrop = useCallback(
        ({ target, dataTransfer }: GridExternalRowDropParams<FileItem>) =>
            isFolder(target) && target.id !== TRASH_ID && dataTransfer.types.includes("Files"),
        [],
    );
    const onExternalRowDrop = useCallback(
        ({ targetId, dataTransfer }: GridExternalRowDropParams<FileItem>) =>
            addFiles([...dataTransfer.files], dropFolder(targetId)),
        [addFiles, dropFolder],
    );
    const getRowDragData = useCallback((rows: FileItem[]) => {
        const data: Record<string, string> = { "text/plain": rows.map((r) => r.name).join("\\n") };
        const [one] = rows;
        if (rows.length === 1 && isTextKind(one.kind)) {
            const text = encodeURIComponent(fileText(one));
            data.DownloadURL = \`text/plain:\${one.name}:data:text/plain;charset=utf-8,\${text}\`;
        }
        return data;
    }, []);

    const crumbDrop = (folderId: string) => ({
        onDragOver: (e: DragEvent) => {
            const rows = e.dataTransfer.types.includes(ROW_DRAG_TYPE);
            const files = e.dataTransfer.types.includes("Files");
            if ((!rows && !files) || folderId === live.current.loc) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = rows ? "move" : "copy";
            setDropCrumb(folderId);
        },
        onDragLeave: () => setDropCrumb(null),
        onDrop: (e: DragEvent) => {
            setDropCrumb(null);
            const raw = e.dataTransfer.getData(ROW_DRAG_TYPE);
            if (!raw && !e.dataTransfer.files.length) return;
            e.preventDefault();
            e.stopPropagation();
            if (raw) moveTo((JSON.parse(raw) as { rowIds: string[] }).rowIds, folderId);
            else addFiles([...e.dataTransfer.files], folderId);
        },
    });

    const menuItems = useCallback<GridGetContextMenuItems<FileItem>>(
        ({ row }) => {
            const item = row.original;
            if (isUp(item))
                return [
                    {
                        id: "open",
                        label: "Open",
                        icon: <OpenInNewIcon fontSize="small" />,
                        shortcut: "Enter",
                        onClick: () => open(item, true),
                    },
                ];
            const items = targetsOf(item.id);
            const one = items.length === 1;
            const { loc, clip } = live.current;
            if (loc === TRASH_ID)
                return [
                    {
                        id: "restore",
                        label: "Restore",
                        icon: <RestoreFromTrashIcon fontSize="small" />,
                        onClick: () => restore(items),
                    },
                    {
                        id: "delete-forever",
                        label: "Delete forever",
                        icon: <DeleteForeverIcon fontSize="small" />,
                        shortcut: "Del",
                        onClick: () => setDoomed(items),
                    },
                ];
            const out: GridMenuItem<GridCellMenuItemId>[] = [
                {
                    id: "open",
                    label: "Open",
                    icon: <OpenInNewIcon fontSize="small" />,
                    shortcut: "Enter",
                    disabled: !one,
                    onClick: () => open(item, true),
                },
            ];
            if (isView(loc) || live.current.listing !== live.current.index.get(loc)?.children)
                out.push({
                    id: "open-location",
                    label: "Open location",
                    disabled: !one,
                    onClick: () => openLocation(item),
                });
            out.push(
                {
                    id: "rename",
                    label: "Rename",
                    icon: <DriveFileRenameOutlineIcon fontSize="small" />,
                    shortcut: "F2",
                    disabled: !one,
                    onClick: () => startRename(item.id),
                },
                "divider",
                {
                    id: "cut",
                    label: "Cut",
                    icon: <ContentCutIcon fontSize="small" />,
                    shortcut: "Ctrl+X",
                    onClick: () => toClip(items, true),
                },
                {
                    id: "copy",
                    label: "Copy",
                    icon: <ContentCopyIcon fontSize="small" />,
                    shortcut: "Ctrl+C",
                    onClick: () => toClip(items, false),
                },
            );
            if (isFolder(item) && one)
                out.push({
                    id: "paste-into",
                    label: "Paste into folder",
                    icon: <ContentPasteIcon fontSize="small" />,
                    disabled: !clip,
                    onClick: () => paste(item.id),
                });
            out.push(
                {
                    id: "duplicate",
                    label: "Duplicate",
                    icon: <FileCopyIcon fontSize="small" />,
                    shortcut: "Ctrl+D",
                    onClick: () => duplicate(items),
                },
                {
                    id: "star",
                    label: item.starred ? "Unstar" : "Star",
                    icon: <StarIcon fontSize="small" />,
                    disabled: !one,
                    onClick: () => saveProperty(item, "starred", !item.starred),
                },
                {
                    id: "copy-path",
                    label: "Copy path",
                    disabled: !one,
                    onClick: () => {
                        const text = pathText(live.current.index.pathTo(item.id));
                        navigator.clipboard?.writeText(text).then(
                            () => say(\`Path copied: \${text}\`),
                            () => say("Clipboard blocked"),
                        );
                    },
                },
                "divider",
                {
                    id: "trash",
                    label: "Move to Trash",
                    icon: <DeleteIcon fontSize="small" />,
                    shortcut: "Del",
                    onClick: () => trash(items),
                },
                {
                    id: "delete-forever",
                    label: "Delete forever",
                    icon: <DeleteForeverIcon fontSize="small" />,
                    shortcut: "Shift+Del",
                    onClick: () => setDoomed(items),
                },
            );
            return out;
        },
        [
            targetsOf,
            restore,
            open,
            openLocation,
            startRename,
            toClip,
            paste,
            duplicate,
            saveProperty,
            say,
            trash,
        ],
    );

    const goToPath = () => {
        const text = (pathDraft ?? "").trim();
        const parts = text.split("/").filter(Boolean);
        const first = parts[0]?.toLowerCase();
        let at = index.get(first === "trash" ? TRASH_ID : HOME_ID);
        if (first === "home" || first === "trash") parts.shift();
        for (const part of parts) {
            at = at?.children?.find(
                (c) => isFolder(c) && c.name.toLowerCase() === part.toLowerCase(),
            );
        }
        if (!at) {
            setPathError(\`Not found: \${text}\`);
            return;
        }
        go(at.id);
    };

    const openChooser = (anchor: HTMLElement) =>
        void loadColumnChooser().then((Chooser) =>
            setChooser({ anchor, Chooser: Chooser as ComponentType<ColumnChooserProps<FileItem>> }),
        );

    // The splitter between the list and the details.
    const startResize = (e: ReactPointerEvent<HTMLElement>) => {
        const startX = e.clientX;
        const startWidth = ui.panel;
        const target = e.currentTarget;
        target.setPointerCapture(e.pointerId);
        const move = (ev: PointerEvent) =>
            setUi((u) => ({
                ...u,
                panel: Math.max(200, Math.min(520, startWidth - (ev.clientX - startX))),
            }));
        const end = () => {
            target.removeEventListener("pointermove", move);
            target.removeEventListener("pointerup", end);
        };
        target.addEventListener("pointermove", move);
        target.addEventListener("pointerup", end);
    };

    const path = isView(loc) ? [] : index.pathTo(loc);
    const crumbs =
        loc === RECENT_ID
            ? [{ id: RECENT_ID, name: "Recent" }]
            : loc === STARRED_ID
              ? [{ id: STARRED_ID, name: "Starred" }]
              : path;
    const previewItem = previewId ? index.get(previewId) : undefined;
    const total = (selected.length ? selected : listing).reduce((s, i) => s + (i.size || 0), 0);
    const status = [
        \`\${listing.length.toLocaleString()} \${listing.length === 1 ? "item" : "items"}\`,
        selected.length ? \`\${selected.length.toLocaleString()} selected\` : "",
        formatBytes(total),
        sizesPending ? "Sizes: calculating" : "",
    ]
        .filter(Boolean)
        .join(", ");
    const one = selected.length === 1 ? selected[0] : undefined;
    const panelLocation = one
        ? pathText(index.pathTo(index.parentOf(one.id)?.id ?? HOME_ID))
        : folder
          ? pathText(path)
          : (crumbs[0]?.name ?? "");
    const inTrash = loc === TRASH_ID;
    const emptySlots = base.length || query ? undefined : inTrash ? TRASH_SLOTS : FOLDER_SLOTS;

    return (
        <Box
            className="fm-root"
            sx={(t) => ({
                "--fm-accent": t.palette.primary.main,
                "--fm-border": t.palette.divider,
            })}
            onKeyDown={(e) => {
                if (e.defaultPrevented || isTextTarget(e.target)) return;
                if (onKey(e.nativeEvent)) e.preventDefault();
            }}
            onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("Files") || inTrash || isView(loc)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
            }}
            onDrop={(e) => {
                if (!e.dataTransfer.files.length || inTrash || isView(loc)) return;
                e.preventDefault();
                addFiles([...e.dataTransfer.files], pasteTarget);
            }}
        >
            <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: "center", mb: 1 }}>
                <Tooltip title="Back (Alt+Left)">
                    <span>
                        <IconButton
                            aria-label="Back"
                            size="small"
                            onClick={back}
                            disabled={!nav.back.length}
                        >
                            <ArrowBackIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title="Forward (Alt+Right)">
                    <span>
                        <IconButton
                            aria-label="Forward"
                            size="small"
                            onClick={forward}
                            disabled={!nav.forward.length}
                        >
                            <ArrowForwardIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title="Up (Alt+Up)">
                    <span>
                        <IconButton
                            aria-label="Up"
                            size="small"
                            onClick={up}
                            disabled={!parentOfLoc}
                        >
                            <ArrowUpwardIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                {pathDraft !== null ? (
                    <TextField
                        size="small"
                        // oxlint-disable-next-line jsx-a11y/no-autofocus -- opened by a click on the path
                        autoFocus
                        label="Path"
                        value={pathDraft}
                        error={!!pathError}
                        helperText={pathError || undefined}
                        onChange={(e) => {
                            setPathDraft(e.target.value);
                            setPathError("");
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") goToPath();
                            else if (e.key === "Escape") setPathDraft(null);
                        }}
                        onBlur={() => setPathDraft(null)}
                        sx={{ flex: 1 }}
                    />
                ) : (
                    <Box
                        className="fm-path"
                        onClick={(e) => {
                            if (e.target === e.currentTarget && folder)
                                setPathDraft(pathText(path));
                        }}
                        sx={{ flex: 1, minWidth: 0 }}
                    >
                        <Breadcrumbs
                            aria-label="Path"
                            separator={<NavigateNextIcon fontSize="small" />}
                        >
                            {crumbs.map((f, i) =>
                                i === crumbs.length - 1 ? (
                                    <Typography
                                        key={f.id}
                                        color="text.primary"
                                        aria-current="page"
                                        {...crumbDrop(f.id)}
                                    >
                                        {f.name}
                                    </Typography>
                                ) : (
                                    <Link
                                        key={f.id}
                                        component="button"
                                        underline="hover"
                                        color="inherit"
                                        onClick={() => go(f.id)}
                                        className={dropCrumb === f.id ? "fm-crumb-drop" : undefined}
                                        {...crumbDrop(f.id)}
                                    >
                                        {f.name}
                                    </Link>
                                ),
                            )}
                        </Breadcrumbs>
                        {folder && (
                            <Tooltip title="Edit path">
                                <IconButton
                                    aria-label="Edit path"
                                    size="small"
                                    onClick={() => setPathDraft(pathText(path))}
                                >
                                    <EditIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Box>
                )}
                <TextField
                    size="small"
                    placeholder={everywhere ? "Search everywhere" : "Search this folder"}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setSearch("")}
                    slotProps={{
                        htmlInput: { "aria-label": "Search" },
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        },
                    }}
                    sx={{ width: 220 }}
                />
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={everywhere ? "all" : "here"}
                    onChange={(_, v) => v && setEverywhere(v === "all")}
                    aria-label="Search scope"
                >
                    <ToggleButton value="here">Folder</ToggleButton>
                    <ToggleButton value="all">Everywhere</ToggleButton>
                </ToggleButtonGroup>
            </Stack>
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 1, alignItems: "center", flexWrap: "wrap", mb: 1 }}
            >
                <Button
                    size="small"
                    startIcon={<NoteAddIcon />}
                    onClick={(e) => setNewMenu(e.currentTarget)}
                    disabled={inTrash}
                >
                    New
                </Button>
                <Tooltip title="Cut (Ctrl+X)">
                    <span>
                        <IconButton
                            aria-label="Cut"
                            size="small"
                            disabled={!selected.length}
                            onClick={() => toClip(selected, true)}
                        >
                            <ContentCutIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title="Copy (Ctrl+C)">
                    <span>
                        <IconButton
                            aria-label="Copy"
                            size="small"
                            disabled={!selected.length}
                            onClick={() => toClip(selected, false)}
                        >
                            <ContentCopyIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title="Paste (Ctrl+V)">
                    <span>
                        <IconButton
                            aria-label="Paste"
                            size="small"
                            disabled={!clip || inTrash}
                            onClick={() => paste()}
                        >
                            <ContentPasteIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title="Rename (F2)">
                    <span>
                        <IconButton
                            aria-label="Rename"
                            size="small"
                            disabled={!one || inTrash}
                            onClick={() => one && startRename(one.id)}
                        >
                            <DriveFileRenameOutlineIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                {inTrash ? (
                    <>
                        <Button
                            size="small"
                            startIcon={<RestoreFromTrashIcon />}
                            disabled={!selected.length}
                            onClick={() => restore(selected)}
                        >
                            Restore
                        </Button>
                        <Button
                            size="small"
                            color="error"
                            startIcon={<DeleteForeverIcon />}
                            disabled={!base.length}
                            onClick={() => setDoomed([...base])}
                        >
                            Empty Trash
                        </Button>
                    </>
                ) : (
                    <Tooltip title="Move to Trash (Del)">
                        <span>
                            <IconButton
                                aria-label="Move to Trash"
                                size="small"
                                disabled={!selected.length}
                                onClick={() => trash(selected)}
                            >
                                <DeleteIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>
                )}
                <Divider orientation="vertical" flexItem />
                <Tooltip
                    title={
                        drive.past.length ? \`Undo: \${drive.past.at(-1)!.label}\` : "Undo (Ctrl+Z)"
                    }
                >
                    <span>
                        <IconButton
                            aria-label="Undo"
                            size="small"
                            disabled={!drive.past.length}
                            onClick={undo}
                        >
                            <UndoIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip
                    title={
                        drive.future.length
                            ? \`Redo: \${drive.future.at(-1)!.label}\`
                            : "Redo (Ctrl+Y)"
                    }
                >
                    <span>
                        <IconButton
                            aria-label="Redo"
                            size="small"
                            disabled={!drive.future.length}
                            onClick={redo}
                        >
                            <RedoIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Divider orientation="vertical" flexItem />
                <TextField
                    select
                    size="small"
                    label="Type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
                    sx={{ minWidth: 150 }}
                >
                    {Object.entries(TYPE_FILTERS).map(([value, { label }]) => (
                        <MenuItem key={value} value={value}>
                            {label}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    select
                    size="small"
                    label="Modified"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value as DateFilter)}
                    sx={{ minWidth: 130 }}
                >
                    {Object.entries(DATE_FILTERS).map(([value, label]) => (
                        <MenuItem key={value} value={value}>
                            {label}
                        </MenuItem>
                    ))}
                </TextField>
                <Box sx={{ flex: 1 }} />
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={view}
                    onChange={(_, v: View | null) => v && setUi((u) => ({ ...u, view: v }))}
                    aria-label="View"
                >
                    <ToggleButton value="details" aria-label="Details">
                        <ViewListIcon fontSize="small" />
                    </ToggleButton>
                    <ToggleButton value="icons" aria-label="Large icons">
                        <GridViewIcon fontSize="small" />
                    </ToggleButton>
                </ToggleButtonGroup>
                <Button
                    size="small"
                    startIcon={<ViewColumnIcon />}
                    disabled={view !== "details"}
                    onClick={(e) => openChooser(e.currentTarget)}
                >
                    Columns
                </Button>
                <FormControlLabel
                    control={
                        <Switch
                            size="small"
                            checked={ui.big}
                            onChange={(e) => switchDrive(e.target.checked)}
                        />
                    }
                    label="Big drive"
                />
                <FormControlLabel
                    control={
                        <Switch
                            size="small"
                            checked={ui.upRow}
                            onChange={(e) => setUi((u) => ({ ...u, upRow: e.target.checked }))}
                        />
                    }
                    label={upText.upRow}
                />
            </Stack>
            <Box
                className="fm-layout"
                sx={{
                    display: "grid",
                    gap: 1,
                    gridTemplateColumns: {
                        xs: "minmax(0, 1fr)",
                        lg: "220px minmax(0, 1fr)",
                        xl: \`220px minmax(0, 1fr) 6px \${ui.panel}px\`,
                    },
                    alignItems: "stretch",
                }}
            >
                <Box
                    component="nav"
                    aria-label="Folders"
                    sx={{ display: { xs: "none", lg: "block" } }}
                >
                    <FolderTree
                        root={root}
                        index={index}
                        current={loc}
                        height={GRID_HEIGHT}
                        onOpen={go}
                        canMoveInto={canMoveInto}
                        onMoveInto={moveTo}
                        onFilesInto={addFiles}
                    />
                </Box>
                <Box
                    component="section"
                    aria-label="Files"
                    sx={{ minWidth: 0 }}
                    onContextMenu={(e) => {
                        if (e.defaultPrevented || view !== "details") return;
                        e.preventDefault();
                        setMenu({ x: e.clientX, y: e.clientY, item: null });
                    }}
                >
                    {view === "details" ? (
                        <Grid
                            apiRef={listApi}
                            aria-label="Files"
                            data={listing}
                            columns={columns}
                            getRowId={itemId}
                            pinnedRows={pinnedRows}
                            pinnedRowsScroll="top"
                            sorting={sorting}
                            onSortingChange={(next) =>
                                setSorting(next.length ? next : [{ ...sorting[0], desc: false }])
                            }
                            initialColumnVisibility={HIDDEN_COLUMNS}
                            persistence={PERSIST}
                            rowSelection={selection}
                            onRowSelectionChange={setSelection}
                            features={LIST_FEATURES}
                            onCellEditCommit={onCommit}
                            onCellKeyDown={onCellKeyDown}
                            onCellDoubleClick={onCellDoubleClick}
                            getContextMenuItems={menuItems}
                            rowClassName={rowClassName}
                            rowDragColumn="name"
                            isValidRowDropTarget={isValidRowDropTarget}
                            onRowDrop={onRowDrop}
                            getRowDragData={getRowDragData}
                            isValidExternalRowDrop={isValidExternalRowDrop}
                            onExternalRowDrop={onExternalRowDrop}
                            slots={emptySlots}
                            initialDensity="compact"
                            height={GRID_HEIGHT}
                        />
                    ) : (
                        <IconView
                            up={upItem}
                            items={listing}
                            selection={selection}
                            onSelectionChange={setSelection}
                            onOpen={(item) => open(item, true)}
                            onContextMenu={(item, x, y) => setMenu({ x, y, item })}
                            cut={cutIds}
                            height={GRID_HEIGHT}
                        />
                    )}
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        component="output"
                        aria-label="Status"
                        className="fm-status"
                    >
                        {status}
                    </Typography>
                </Box>
                <Box
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a splitter the pointer drags
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize details"
                    className="fm-splitter"
                    onPointerDown={startResize}
                    sx={{ display: { xs: "none", xl: "block" } }}
                />
                <Box sx={{ display: { xs: "none", xl: "block" }, height: GRID_HEIGHT }}>
                    <DetailsPanel
                        items={selected}
                        folder={folder}
                        location={panelLocation}
                        save={saveProperty}
                    />
                </Box>
            </Box>
            <Menu open={!!newMenu} anchorEl={newMenu} onClose={() => setNewMenu(null)}>
                <MenuItem
                    onClick={() => {
                        setNewMenu(null);
                        newFolder();
                    }}
                >
                    <ListItemIcon>
                        <CreateNewFolderIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText primary="Folder" secondary="Ctrl+Shift+N" />
                </MenuItem>
                <Divider />
                {TEMPLATES.map((t) => (
                    <MenuItem
                        key={t.label}
                        onClick={() => {
                            setNewMenu(null);
                            create(t.name, kindOfName(t.name), t.text);
                        }}
                    >
                        <ListItemText primary={t.label} secondary={t.name} />
                    </MenuItem>
                ))}
            </Menu>
            <Menu
                open={!!menu}
                onClose={() => setMenu(null)}
                anchorReference="anchorPosition"
                anchorPosition={menu ? { top: menu.y, left: menu.x } : undefined}
            >
                {menu?.item
                    ? [
                          <MenuItem
                              key="open"
                              onClick={() => (setMenu(null), open(menu.item!, true))}
                          >
                              Open
                          </MenuItem>,
                          <MenuItem
                              key="rename"
                              disabled={isUp(menu.item)}
                              onClick={() => (setMenu(null), startRename(menu.item!.id))}
                          >
                              Rename
                          </MenuItem>,
                          <MenuItem
                              key="trash"
                              disabled={isUp(menu.item)}
                              onClick={() => (setMenu(null), trash(targetsOf(menu.item!.id)))}
                          >
                              {inTrash ? "Delete forever" : "Move to Trash"}
                          </MenuItem>,
                      ]
                    : [
                          <MenuItem
                              key="folder"
                              disabled={inTrash}
                              onClick={() => (setMenu(null), newFolder())}
                          >
                              New folder
                          </MenuItem>,
                          <MenuItem
                              key="file"
                              disabled={inTrash}
                              onClick={() => (setMenu(null), create(TEMPLATES[0].name, "text", ""))}
                          >
                              New text file
                          </MenuItem>,
                          <MenuItem
                              key="paste"
                              disabled={!clip || inTrash}
                              onClick={() => (setMenu(null), paste())}
                          >
                              Paste
                          </MenuItem>,
                          <MenuItem
                              key="undo"
                              disabled={!drive.past.length}
                              onClick={() => (setMenu(null), undo())}
                          >
                              Undo
                          </MenuItem>,
                      ]}
            </Menu>
            {chooser && (
                <chooser.Chooser
                    table={listApi.current!.table}
                    open
                    anchorEl={chooser.anchor}
                    onClose={() => setChooser(null)}
                />
            )}
            <ConflictDialog ask={conflict} onClose={() => setConflict(null)} />
            <DeleteDialog
                items={doomed}
                onConfirm={() => doomed && deleteForever(doomed)}
                onClose={() => setDoomed(null)}
            />
            <PreviewDialog item={previewItem} onClose={() => setPreviewId(null)} />
            <Dialog open={!!renameAsk} onClose={() => setRenameAsk(null)} maxWidth="xs" fullWidth>
                <DialogTitle>Rename</DialogTitle>
                <DialogContent>
                    <TextField
                        // oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog's only field
                        autoFocus
                        fullWidth
                        margin="dense"
                        label="Name"
                        value={renameAsk?.name ?? ""}
                        error={!!renameAsk?.error}
                        helperText={renameAsk?.error || " "}
                        onChange={(e) =>
                            renameAsk &&
                            setRenameAsk({
                                ...renameAsk,
                                name: e.target.value,
                                error: nameError(renameAsk.item, e.target.value),
                            })
                        }
                        onKeyDown={(e) => {
                            if (e.key !== "Enter" || !renameAsk) return;
                            if (nameError(renameAsk.item, renameAsk.name)) return;
                            const name = renameAsk.name.trim();
                            apply(\`Renamed: \${name}\`, (r, i) =>
                                renameItem(r, i, renameAsk.item.id, name),
                            );
                            setRenameAsk(null);
                        }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setRenameAsk(null)}>Cancel</Button>
                </DialogActions>
            </Dialog>
            <Snackbar
                open={notice !== null}
                onClose={(_, reason) => reason !== "clickaway" && setNotice(null)}
                autoHideDuration={6000}
                message={notice?.message}
                action={
                    notice?.undo && drive.past.length ? (
                        <Button
                            color="inherit"
                            size="small"
                            onClick={() => {
                                undo();
                            }}
                        >
                            Undo
                        </Button>
                    ) : undefined
                }
            />
        </Box>
    );
}

export default function FileManagerDemo(): JSX.Element {
    const gallery = useTheme();
    const mode = gallery.palette.mode;
    const theme = useMemo(
        () =>
            createTheme({
                components: gallery.components,
                palette: { mode, primary: { main: PRIMARY[mode] }, grid: GRID_COLORS[mode] },
            }),
        [gallery.components, mode],
    );
    return (
        <ThemeProvider theme={theme}>
            <FileManager />
        </ThemeProvider>
    );
}
`;export{e as default};