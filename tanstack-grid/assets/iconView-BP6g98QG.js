var e=`import { Box, Typography } from "@mui/material";
import {
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type JSX,
    type KeyboardEvent,
    type MouseEvent,
} from "react";

import type { GridState } from "../../../index";
import { FileIcon, UpIcon } from "./fileIcons";
import { isUp, type FileItem } from "./files";
import { ImagePreview } from "./preview";
import { useUpText } from "./upText";

type Selection = GridState["rowSelection"];

const TILE_W = 116;
const TILE_H = 120;
const OVERSCAN_ROWS = 2;

/** Large icons in a windowed grid of tiles: click, Ctrl, Shift and arrow keys select, Enter opens. */
export function IconView({
    up,
    items: listed,
    selection,
    onSelectionChange,
    onOpen,
    onContextMenu,
    cut,
    height,
}: {
    /** The ".." tile, first; never selected. */
    up?: FileItem;
    items: readonly FileItem[];
    selection: Selection;
    onSelectionChange: (next: Selection) => void;
    onOpen: (item: FileItem) => void;
    onContextMenu: (item: FileItem | null, x: number, y: number) => void;
    cut: ReadonlySet<string>;
    height: number;
}): JSX.Element {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(800);
    const [scrollTop, setScrollTop] = useState(0);
    const [focus, setFocus] = useState(0);
    const anchor = useRef(0);
    const items = useMemo(() => (up ? [up, ...listed] : listed), [up, listed]);
    const text = useUpText();
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const observer = new ResizeObserver(() => setWidth(el.clientWidth));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const perRow = Math.max(1, Math.floor((width - 8) / TILE_W));
    const rows = Math.ceil(items.length / perRow);
    const firstRow = Math.max(0, Math.floor(scrollTop / TILE_H) - OVERSCAN_ROWS);
    const lastRow = Math.min(rows, Math.ceil((scrollTop + height) / TILE_H) + OVERSCAN_ROWS);
    const shown = items.slice(firstRow * perRow, lastRow * perRow);

    const range = (from: number, to: number): Selection => {
        const out: Selection = {};
        for (let i = Math.min(from, to); i <= Math.max(from, to); i++)
            if (!isUp(items[i])) out[items[i].id] = true;
        return out;
    };

    const select = (
        index: number,
        e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean },
    ) => {
        const id = items[index]?.id;
        if (!id) return;
        if (isUp(items[index])) {
            if (!e.shiftKey && !e.ctrlKey && !e.metaKey) onSelectionChange({});
        } else if (e.shiftKey) onSelectionChange(range(anchor.current, index));
        else if (e.ctrlKey || e.metaKey) {
            const next = { ...selection };
            if (next[id]) delete next[id];
            else next[id] = true;
            onSelectionChange(next);
            anchor.current = index;
        } else {
            onSelectionChange({ [id]: true });
            anchor.current = index;
        }
        setFocus(index);
    };

    const reveal = (index: number) => {
        const el = ref.current;
        if (!el) return;
        const top = Math.floor(index / perRow) * TILE_H;
        if (top < el.scrollTop) el.scrollTop = top;
        else if (top + TILE_H > el.scrollTop + el.clientHeight)
            el.scrollTop = top + TILE_H - el.clientHeight;
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const moves: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -perRow,
            ArrowDown: perRow,
            Home: -items.length,
            End: items.length,
        };
        if (e.key in moves && !e.altKey) {
            e.preventDefault();
            const next = Math.max(0, Math.min(items.length - 1, focus + moves[e.key]));
            select(next, { shiftKey: e.shiftKey, ctrlKey: false, metaKey: false });
            reveal(next);
        } else if (e.key === "Enter" && items[focus] && !e.altKey) {
            e.preventDefault();
            onOpen(items[focus]);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
            e.preventDefault();
            onSelectionChange(range(0, items.length - 1));
        }
    };

    const tileAt = (e: MouseEvent) =>
        Number((e.target as Element).closest<HTMLElement>("[data-index]")?.dataset.index ?? NaN);

    return (
        <Box
            ref={ref}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a windowed list of tiles
            role="listbox"
            aria-label="Large icons"
            aria-multiselectable
            tabIndex={0}
            aria-activedescendant={items[focus] ? \`fm-tile-\${items[focus].id}\` : undefined}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            onKeyDown={onKeyDown}
            onMouseDown={(e) => {
                const i = tileAt(e);
                if (Number.isNaN(i)) {
                    if (!e.ctrlKey && !e.shiftKey && e.button === 0) onSelectionChange({});
                } else if (e.button === 0 || !selection[items[i].id]) select(i, e);
            }}
            onDoubleClick={(e) => {
                const i = tileAt(e);
                if (!Number.isNaN(i)) onOpen(items[i]);
            }}
            onContextMenu={(e) => {
                e.preventDefault();
                const i = tileAt(e);
                onContextMenu(Number.isNaN(i) ? null : items[i], e.clientX, e.clientY);
            }}
            className="fm-icons"
            sx={{ height, overflow: "auto", position: "relative" }}
        >
            <Box sx={{ height: rows * TILE_H, position: "relative" }}>
                {shown.map((item, k) => {
                    const i = firstRow * perRow + k;
                    const selected = !!selection[item.id];
                    return (
                        <Box
                            key={item.id}
                            id={\`fm-tile-\${item.id}\`}
                            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a tile of the list
                            role="option"
                            aria-selected={selected}
                            data-index={i}
                            className={\`fm-tile\${selected ? " fm-tile-selected" : ""}\${
                                i === focus ? " fm-tile-focus" : ""
                            }\${cut.has(item.id) ? " fm-row-cut" : ""}\`}
                            style={{
                                left: 4 + (i % perRow) * TILE_W,
                                top: Math.floor(i / perRow) * TILE_H,
                                width: TILE_W - 8,
                                height: TILE_H - 8,
                            }}
                        >
                            <Box className="fm-tile-thumb">
                                {isUp(item) ? (
                                    <UpIcon fontSize="large" />
                                ) : item.kind === "image" ? (
                                    <ImagePreview item={item} />
                                ) : (
                                    <FileIcon kind={item.kind} fontSize="large" />
                                )}
                            </Box>
                            <Typography variant="caption" className="fm-tile-name">
                                {isUp(item) ? (
                                    <>
                                        <span aria-hidden>..</span>
                                        <span className="fm-sr-only">
                                            {text.upTo(item.upTo ?? "")}
                                        </span>
                                    </>
                                ) : (
                                    item.name
                                )}
                            </Typography>
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
}
`;export{e as default};