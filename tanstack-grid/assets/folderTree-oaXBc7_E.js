var e=`import DeleteIcon from "@mui/icons-material/Delete";
import HistoryIcon from "@mui/icons-material/History";
import HomeIcon from "@mui/icons-material/Home";
import StarIcon from "@mui/icons-material/Star";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";

import {
    Grid,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type GridExternalRowDropParams,
    type GridRow,
    type GridRowDropParams,
    type GridState,
} from "../../../index";
import { FileIcon } from "./fileIcons";
import { blankItem, HOME_ID, isFolder, TRASH_ID, type FileIndex, type FileItem } from "./files";

type Selection = GridState["rowSelection"];
type Expanded = GridState["expanded"];

export const RECENT_ID = "view:recent";
export const STARRED_ID = "view:starred";
const RECENT: FileItem = { ...blankItem("Recent", "folder"), id: RECENT_ID };
const STARRED: FileItem = { ...blankItem("Starred", "folder"), id: STARRED_ID };
export const isView = (id: string): boolean => id === RECENT_ID || id === STARRED_ID;

const NAME_ORDER = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const subfolderCache = new WeakMap<FileItem, FileItem[] | undefined>();
/** The tree's children: subfolders by name; the Trash shows none. */
const subfolders = (item: FileItem): FileItem[] | undefined => {
    if (item.id === TRASH_ID || !item.children) return undefined;
    if (subfolderCache.has(item)) return subfolderCache.get(item);
    const folders = item.children
        .filter(isFolder)
        .sort((a, b) => NAME_ORDER.compare(a.name, b.name));
    const result = folders.length ? folders : undefined;
    subfolderCache.set(item, result);
    return result;
};

const ICONS: Record<string, JSX.Element> = {
    [HOME_ID]: <HomeIcon fontSize="small" color="primary" className="fm-icon" />,
    [TRASH_ID]: <DeleteIcon fontSize="small" color="action" className="fm-icon" />,
    [RECENT_ID]: <HistoryIcon fontSize="small" color="action" className="fm-icon" />,
    [STARRED_ID]: <StarIcon fontSize="small" color="warning" className="fm-icon" />,
};

const columns: GridColumnDef<FileItem>[] = [
    textColumn<FileItem>("name", {
        header: "Folders",
        flex: 1,
        cell: ({ row }) => (
            <span className="fm-name">
                {ICONS[row.original.id] ?? <FileIcon kind="folder" />}
                <span className="fm-name-text">{row.original.name}</span>
            </span>
        ),
    }),
];

const FEATURES = {
    toolbar: false,
    pagination: false,
    selectionColumn: false,
    sorting: false,
    columnFilters: false,
    columnReorder: false,
    columnResize: false,
    columnPinning: false,
    columnChooser: false,
    grouping: false,
    groupingZone: false,
    find: false,
} as const;
const SELECTION = { multiple: false, drag: false } as const;
const itemId = (item: FileItem) => item.id;

/** The folder tree: Home's folders, the Trash, Recent and Starred; a drop target for moves and files. */
export function FolderTree({
    root,
    index,
    current,
    height,
    onOpen,
    canMoveInto,
    onMoveInto,
    onFilesInto,
}: {
    root: FileItem;
    index: FileIndex;
    /** A folder id or a view id. */
    current: string;
    height: number;
    onOpen: (id: string) => void;
    canMoveInto: (ids: readonly string[], folderId: string) => boolean;
    onMoveInto: (ids: string[], folderId: string) => void;
    onFilesInto: (files: File[], folderId: string) => void;
}): JSX.Element {
    const api = useGridApiRef<FileItem>();
    const data = useMemo(
        () => [index.get(HOME_ID)!, index.get(TRASH_ID)!, RECENT, STARRED],
        // The index changes with the root.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [root],
    );
    const [expanded, setExpanded] = useState<Expanded>({ [HOME_ID]: true });
    // The open folder's path stays expanded.
    const [shownFor, setShownFor] = useState("");
    if (shownFor !== current) {
        setShownFor(current);
        const path = index.pathTo(current).slice(0, -1);
        if (expanded !== true && path.some((f) => !expanded[f.id]))
            setExpanded({ ...expanded, ...Object.fromEntries(path.map((f) => [f.id, true])) });
    }
    // Follows the open folder: its row scrolls into view.
    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            const table = api.current?.table;
            const at = table?.getRowModel().rows.findIndex((r) => r.id === current) ?? -1;
            if (at >= 0) api.current?.scrollToIndexes({ rowIndex: at });
        });
        return () => cancelAnimationFrame(frame);
    }, [api, current, expanded]);

    const selection = useMemo<Selection>(() => ({ [current]: true }), [current]);
    const onSelection = useCallback(
        (next: Selection) => {
            const id = Object.keys(next).find((k) => next[k] && k !== current);
            if (id) onOpen(id);
        },
        [current, onOpen],
    );

    const isTarget = (id: string) => !isView(id);
    const isValidRowDropTarget = useCallback(
        (dragged: GridRow<FileItem>[], target: GridRow<FileItem>) =>
            isTarget(target.id) &&
            canMoveInto(
                dragged.map((r) => r.id),
                target.id,
            ),
        [canMoveInto],
    );
    // Between folders means into their parent.
    const onRowDrop = useCallback(
        ({ rowIds, targetId, position }: GridRowDropParams<FileItem>) => {
            const folder = position === "inside" ? targetId : index.parentOf(targetId)?.id;
            if (folder && canMoveInto(rowIds, folder)) onMoveInto(rowIds, folder);
        },
        [index, canMoveInto, onMoveInto],
    );
    const isValidExternalRowDrop = useCallback(
        ({ targetId, rowIds, dataTransfer }: GridExternalRowDropParams<FileItem>) => {
            if (!isTarget(targetId)) return false;
            if (rowIds) return canMoveInto(rowIds, targetId);
            return dataTransfer.types.includes("Files") && targetId !== TRASH_ID;
        },
        [canMoveInto],
    );
    const onExternalRowDrop = useCallback(
        ({ targetId, rowIds, dataTransfer }: GridExternalRowDropParams<FileItem>) => {
            if (rowIds) onMoveInto(rowIds, targetId);
            else if (dataTransfer.files.length) onFilesInto([...dataTransfer.files], targetId);
        },
        [onMoveInto, onFilesInto],
    );

    return (
        <Grid
            apiRef={api}
            aria-label="Folders"
            data={data}
            columns={columns}
            getRowId={itemId}
            getSubRows={subfolders}
            expanded={expanded}
            onExpandedChange={setExpanded}
            rowSelection={selection}
            onRowSelectionChange={onSelection}
            selection={SELECTION}
            features={FEATURES}
            rowDragColumn="name"
            isValidRowDropTarget={isValidRowDropTarget}
            onRowDrop={onRowDrop}
            isValidExternalRowDrop={isValidExternalRowDrop}
            onExternalRowDrop={onExternalRowDrop}
            initialDensity="compact"
            height={height}
        />
    );
}
`;export{e as default};