var e=`import { Box, Button, Stack, Switch, FormControlLabel, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useCallback, useMemo, useState, type JSX } from "react";

import {
    Grid,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridApi,
    type GridCellParams,
    type GridColumnDef,
    type GridGetContextMenuItems,
    type GridRow,
    type GridScrollParams,
    type GridState,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import {
    changedFields,
    FIELDS,
    makeVersions,
    sideRow,
    type Field,
    type Pair,
    type SideRow,
} from "./diffData";

const FIRST_PAIRS = makeVersions(20_000);
const integer = new Intl.NumberFormat("en-US");
type Side = "left" | "right";

const CURRENCY = { style: "currency", currency: "USD" } as const;
const field =
    <K extends Field>(key: K) =>
    (r: SideRow) =>
        r.item?.[key];
const columns: GridColumnDef<SideRow>[] = [
    textColumn<SideRow>((r) => r.key, { id: "sku", header: "SKU", size: 120 }),
    textColumn<SideRow>(field("name"), { id: "name", header: "Name", size: 180 }),
    textColumn<SideRow>(field("category"), { id: "category", header: "Category", size: 120 }),
    textColumn<SideRow>(field("supplier"), { id: "supplier", header: "Supplier", size: 120 }),
    numberColumn<SideRow>(field("price"), {
        id: "price",
        header: "Price",
        size: 100,
        format: CURRENCY,
    }),
    numberColumn<SideRow>(field("stock"), { id: "stock", header: "Stock", size: 90 }),
    numberColumn<SideRow>(field("rating"), {
        id: "rating",
        header: "Rating",
        size: 90,
        format: { minimumFractionDigits: 1 },
    }),
];

const rowKey = (r: SideRow) => r.key;
const FEATURES = {
    pagination: false,
    sorting: false,
    selectionColumn: false,
    groupingZone: false,
    columnFilters: false,
    toolbar: false,
} as const;
const rowClass = (row: GridRow<SideRow>) =>
    row.original.item ? \`diff-\${row.original.status}\` : "diff-gap";
const cellClass = (params: GridCellParams<SideRow>) =>
    params.row.changed.has(params.field as Field) ? "diff-cell" : undefined;
const onlyChanges = (row: SideRow) => row.status !== "same";

// Unchanged pairs keep their row objects, so a resolved cell rebuilds one row, not 20,000.
const rowCache = { left: new WeakMap<Pair, SideRow>(), right: new WeakMap<Pair, SideRow>() };
const rowsOf = (pairs: readonly Pair[], side: Side): SideRow[] =>
    pairs.map((p) => {
        let row = rowCache[side].get(p);
        if (!row) rowCache[side].set(p, (row = sideRow(p, side)));
        return row;
    });

/** A place to stop on: a changed cell, or a row only one version has. */
interface Stop {
    index: number;
    key: string;
    field: string;
    /** The version that has the row; a changed cell is in both. */
    side: Side;
}

const stopsOf = (pairs: readonly Pair[]): Stop[] => {
    const out: Stop[] = [];
    pairs.forEach((p, index) => {
        if (!p.left || !p.right) {
            out.push({ index, key: p.key, field: "sku", side: p.left ? "left" : "right" });
            return;
        }
        for (const f of FIELDS)
            if (p.changed.has(f)) out.push({ index, key: p.key, field: f, side: "right" });
    });
    return out;
};

/** \`pair\` after taking \`from\`'s version: a field, or the whole row (which may delete it). */
const take = (pair: Pair, from: Side, fieldId?: string): Pair => {
    const source = pair[from];
    const to: Side = from === "left" ? "right" : "left";
    const target = pair[to];
    const next =
        fieldId && FIELDS.includes(fieldId as Field) && source && target
            ? { ...target, [fieldId]: source[fieldId as Field] }
            : source;
    const left = to === "left" ? next : pair.left;
    const right = to === "right" ? next : pair.right;
    return { key: pair.key, left, right, changed: changedFields(left, right) };
};

export default function DataDiffDemo(): JSX.Element {
    const [pairs, setPairs] = useState<Pair[]>(FIRST_PAIRS);
    const [at, setAt] = useState(-1);
    const [changesOnly, setChangesOnly] = useState(false);
    const [columnSizing, setColumnSizing] = useState<GridState["columnSizing"]>({});
    const [columnOrder, setColumnOrder] = useState<GridState["columnOrder"]>([]);
    const leftApi = useGridApiRef<SideRow>();
    const rightApi = useGridApiRef<SideRow>();

    const leftRows = useMemo(() => rowsOf(pairs, "left"), [pairs]);
    const rightRows = useMemo(() => rowsOf(pairs, "right"), [pairs]);
    const stops = useMemo(() => stopsOf(pairs), [pairs]);
    const counts = useMemo(() => {
        let cells = 0;
        let added = 0;
        let removed = 0;
        for (const p of pairs) {
            cells += p.changed.size;
            if (!p.left) added++;
            if (!p.right) removed++;
        }
        return { cells, added, removed };
    }, [pairs]);

    // Each grid follows the other; \`source: "api"\` is the echo of that follow, so it stops there.
    const follow = useCallback(
        (other: { current: GridApi<SideRow> | null }) => (params: GridScrollParams) => {
            if (params.source === "user")
                other.current?.scroll({ top: params.top, left: params.left });
        },
        [],
    );
    const followLeft = useMemo(() => follow(rightApi), [follow, rightApi]);
    const followRight = useMemo(() => follow(leftApi), [follow, leftApi]);

    const goTo = useCallback(
        (next: number) => {
            const stop = stops[next];
            if (!stop) return;
            setAt(next);
            (stop.side === "left" ? leftApi : rightApi).current?.setCellFocus(stop.key, stop.field);
        },
        [stops, leftApi, rightApi],
    );
    const step = (by: 1 | -1) => {
        if (!stops.length) return;
        goTo(at < 0 ? (by > 0 ? 0 : stops.length - 1) : (at + by + stops.length) % stops.length);
    };

    const resolve = useCallback((key: string, from: Side, fieldId?: string) => {
        setPairs((old) => {
            const index = old.findIndex((p) => p.key === key);
            if (index < 0) return old;
            const next = old.slice();
            const pair = take(old[index], from, fieldId);
            // Both versions dropped the row: it leaves the comparison.
            if (!pair.left && !pair.right) next.splice(index, 1);
            else next[index] = pair;
            return next;
        });
    }, []);
    const current = stops[at];
    const takeCurrent = (from: Side) => {
        if (!current) return;
        resolve(current.key, from, current.field === "sku" ? undefined : current.field);
        // The next stop moves into this place: stay on the same number.
        setAt((a) => Math.min(a, stops.length - 2));
    };

    const menuItems: GridGetContextMenuItems<SideRow> = useCallback(
        ({ row, column }, defaults) => {
            const r = row.original;
            if (r.status === "same") return defaults;
            const cell = r.status === "changed" ? column.id : undefined;
            if (cell && !r.changed.has(cell as Field)) return defaults;
            return [
                {
                    id: "take-left",
                    label: cell ? "Take left value" : "Take left row",
                    onClick: () => resolve(r.key, "left", cell),
                },
                {
                    id: "take-right",
                    label: cell ? "Take right value" : "Take right row",
                    onClick: () => resolve(r.key, "right", cell),
                },
                "divider",
                ...defaults,
            ];
        },
        [resolve],
    );

    const gridProps = {
        columns,
        getRowId: rowKey,
        features: FEATURES,
        rowClassName: rowClass,
        getCellClassName: cellClass,
        externalFilter: changesOnly ? onlyChanges : undefined,
        columnSizing,
        onColumnSizingChange: setColumnSizing,
        columnOrder,
        onColumnOrderChange: setColumnOrder,
        getContextMenuItems: menuItems,
        density: "compact" as const,
        height: 560,
    };

    return (
        <Box
            sx={(theme) => ({
                "& .diff-cell": { backgroundColor: alpha(theme.palette.warning.main, 0.3) },
                "& tr.diff-added td": { backgroundColor: alpha(theme.palette.success.main, 0.18) },
                "& tr.diff-removed td": { backgroundColor: alpha(theme.palette.error.main, 0.16) },
                "& tr.diff-gap td": {
                    backgroundImage: \`repeating-linear-gradient(135deg, transparent 0 6px, \${alpha(theme.palette.text.primary, 0.08)} 6px 8px)\`,
                },
            })}
        >
            <ControlBar>
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() => step(-1)}
                    disabled={!stops.length}
                >
                    Previous change
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() => step(1)}
                    disabled={!stops.length}
                >
                    Next change
                </Button>
                <Button size="small" onClick={() => takeCurrent("left")} disabled={!current}>
                    Take left
                </Button>
                <Button size="small" onClick={() => takeCurrent("right")} disabled={!current}>
                    Take right
                </Button>
                <FormControlLabel
                    control={
                        <Switch checked={changesOnly} onChange={(_, on) => setChangesOnly(on)} />
                    }
                    label="Changes only"
                />
                <ValueRow
                    label="Change"
                    value={\`\${current ? integer.format(at + 1) : 0} / \${integer.format(stops.length)}\`}
                />
                <ValueRow label="Changed cells" value={integer.format(counts.cells)} />
                <ValueRow label="Added rows" value={integer.format(counts.added)} />
                <ValueRow label="Removed rows" value={integer.format(counts.removed)} />
            </ControlBar>
            <Stack
                direction={{ xs: "column", lg: "row" }}
                useFlexGap
                sx={{ gap: 2, "& > *": { flex: 1, minWidth: 0 } }}
            >
                <Box>
                    <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
                        Version A
                    </Typography>
                    <Grid
                        {...gridProps}
                        aria-label="Version A"
                        apiRef={leftApi}
                        data={leftRows}
                        onScrollPositionChange={followLeft}
                    />
                </Box>
                <Box>
                    <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
                        Version B
                    </Typography>
                    <Grid
                        {...gridProps}
                        aria-label="Version B"
                        apiRef={rightApi}
                        data={rightRows}
                        onScrollPositionChange={followRight}
                    />
                </Box>
            </Stack>
        </Box>
    );
}
`;export{e as default};