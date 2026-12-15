var e=`import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import type { JSX, MouseEvent, PointerEvent, RefObject } from "react";

import {
    createGridColumnHelper,
    dateColumn,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridRow,
    type GridSortComparator,
} from "../../../index";
import { FileIcon, UpIcon } from "./fileIcons";
import { useUpText } from "./upText";
import {
    exactBytes,
    formatBytes,
    isFolder,
    isUp,
    LONG_DATE,
    relativeDate,
    TAG_NAMES,
    tagColor,
    tagList,
    typeLabel,
    type FileItem,
} from "./files";

/** What the columns read from the manager when a cell renders, edits or is pressed. */
export interface ColumnHost {
    /** The row the name editor may open on. */
    renaming: () => string | null;
    /** Why \`name\` cannot be the item's new name, or null. */
    nameError: (item: FileItem, name: string) => string | null;
    /** The folder path the Location column shows. */
    locationOf: (item: FileItem) => string;
    onNamePointerDown: (item: FileItem, event: PointerEvent) => void;
    onNameClick: (item: FileItem, event: MouseEvent) => void;
}

const NAME_ORDER = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const byName = (a: FileItem, b: FileItem) => NAME_ORDER.compare(a.name, b.name);

type ItemCompare = (a: FileItem, b: FileItem) => number;
type RowLike = GridRow<FileItem>;

/** Folders above files in both directions, then \`compare\` in the sort's direction, then names. */
const foldersFirst = (compare: ItemCompare) => {
    const make =
        (sign: number): GridSortComparator<unknown, RowLike> =>
        (_a, _b, rowA, rowB) => {
            const a = rowA.original;
            const b = rowB.original;
            const folderA = isFolder(a);
            if (folderA !== isFolder(b)) return folderA ? -1 : 1;
            return sign * (compare(a, b) || byName(a, b));
        };
    const asc = make(1);
    const desc = make(-1);
    return (direction: "asc" | "desc") => (direction === "asc" ? asc : desc);
};

const sizeOrder = (a: FileItem, b: FileItem) => (a.size || 0) - (b.size || 0);

/** "..": the parent folder; screen readers hear where it goes. */
function UpName({ item }: { item: FileItem }): JSX.Element {
    const t = useUpText();
    return (
        <span className="fm-name">
            <UpIcon />
            <span className="fm-name-text" aria-hidden>
                ..
            </span>
            <span className="fm-sr-only">{t.upTo(item.upTo ?? "")}</span>
        </span>
    );
}

function NameCell({ item, host }: { item: FileItem; host: RefObject<ColumnHost> }): JSX.Element {
    if (isUp(item)) return <UpName item={item} />;
    return (
        <span className="fm-name">
            <FileIcon kind={item.kind} />
            {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- F2 is the key */}
            <span
                className="fm-name-text"
                onPointerDown={(e) => host.current.onNamePointerDown(item, e)}
                onClick={(e) => host.current.onNameClick(item, e)}
            >
                {item.name}
            </span>
        </span>
    );
}

function TagChips({ tags }: { tags: string }): JSX.Element | null {
    const list = tagList(tags);
    if (!list.length) return null;
    return (
        <span className="fm-tags">
            {list.map((tag) => (
                <span key={tag} className="fm-tag" style={{ backgroundColor: tagColor(tag) }}>
                    {tag}
                </span>
            ))}
        </span>
    );
}

const helper = createGridColumnHelper<FileItem>();

/** The list's columns; \`location\` adds a Location column for lists from many folders. */
export const fileColumns = (
    host: RefObject<ColumnHost>,
    location: boolean,
): GridColumnDef<FileItem>[] => [
    textColumn<FileItem>("name", {
        size: 280,
        minSize: 200,
        flex: 1,
        cell: ({ row }) => <NameCell item={row.original} host={host} />,
        meta: {
            getSortComparator: foldersFirst(() => 0),
            editable: (item: FileItem) => host.current.renaming() === item.id,
            validate: (value, item: FileItem) => host.current.nameError(item, String(value ?? "")),
        },
    }),
    ...(location
        ? [
              textColumn<FileItem>((item) => host.current.locationOf(item), {
                  id: "location",
                  header: "Location",
                  size: 220,
              }),
          ]
        : []),
    dateColumn<FileItem>("modified", {
        size: 150,
        cell: ({ row }) =>
            isUp(row.original) ? null : (
                <span title={LONG_DATE.format(row.original.modified)}>
                    {relativeDate(row.original.modified)}
                </span>
            ),
        meta: { getSortComparator: foldersFirst((a, b) => +a.modified - +b.modified) },
    }),
    textColumn<FileItem>((item) => (isUp(item) ? "" : typeLabel(item)), {
        id: "type",
        size: 140,
        meta: {
            getSortComparator: foldersFirst((a, b) => typeLabel(a).localeCompare(typeLabel(b))),
        },
    }),
    numberColumn<FileItem>("size", {
        size: 100,
        cell: ({ row }) => {
            const size = row.original.size;
            if (isUp(row.original)) return null;
            return Number.isFinite(size) ? (
                <span title={exactBytes(size)}>{formatBytes(size)}</span>
            ) : (
                <span className="fm-muted" title="Calculating">
                    …
                </span>
            );
        },
        meta: { getSortComparator: foldersFirst(sizeOrder) },
    }),
    textColumn<FileItem>("tags", {
        size: 150,
        cell: ({ row }) => <TagChips tags={row.original.tags} />,
        meta: {
            editable: true,
            getSortComparator: foldersFirst((a, b) => a.tags.localeCompare(b.tags)),
            validate: (value) => {
                const unknown = tagList(String(value ?? "")).find((t) => !TAG_NAMES.includes(t));
                return unknown ? \`Unknown tag: \${unknown}\` : null;
            },
        },
    }),
    helper.accessor("starred", {
        id: "starred",
        header: "Star",
        size: 64,
        enableColumnFilter: false,
        cell: ({ row }) =>
            isUp(row.original) ? null : row.original.starred ? (
                <StarIcon fontSize="small" color="warning" titleAccess="Starred" />
            ) : (
                <StarBorderIcon fontSize="small" className="fm-star-off" />
            ),
        meta: {
            editable: true,
            editor: "checkbox",
            getSortComparator: foldersFirst((a, b) => +a.starred - +b.starred),
        },
    }),
    dateColumn<FileItem>("created", {
        size: 150,
        cell: ({ row }) =>
            isUp(row.original) ? null : (
                <span title={LONG_DATE.format(row.original.created)}>
                    {relativeDate(row.original.created)}
                </span>
            ),
        meta: { getSortComparator: foldersFirst((a, b) => +a.created - +b.created) },
    }),
    textColumn<FileItem>("owner", {
        size: 130,
        meta: { getSortComparator: foldersFirst((a, b) => a.owner.localeCompare(b.owner)) },
    }),
    textColumn<FileItem>("comment", {
        size: 200,
        meta: { editable: true },
    }),
];

/** Hidden until the column chooser shows them. */
export const HIDDEN_COLUMNS = { created: false, owner: false, comment: false };
`;export{e as default};