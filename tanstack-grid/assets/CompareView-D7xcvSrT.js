var e=`import { Chip, Stack, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import Grid, {
    statusColumn,
    type GridCellParams,
    type GridColumnDef,
    type GridRow,
} from "../../../../../index";
import type { SheetRow } from "./datasets";
import type { StudioText } from "./text";
import { sameRows, type CompareRow, type CompareRows, type SheetDiff } from "./versions";

export interface CompareModel {
    readonly diff: SheetDiff;
    readonly view: CompareRows;
    readonly columns: GridColumnDef<SheetRow>[];
}

const FEATURES = { pagination: false, quickFilter: true, groupingZone: false } as const;
const PINNED = { start: ["change"], end: [] };
const rowKey = (r: CompareRow) => r.key;
const rowClass = (row: GridRow<CompareRow>) => \`studio-diff-\${row.original.change}\`;

/** Two versions side by side as rows: Before and After pairs, added and removed rows, changed cells marked. */
export default function CompareView({
    model,
    text,
    title,
}: {
    readonly model: CompareModel;
    readonly text: StudioText;
    readonly title: string;
}): JSX.Element {
    const [all, setAll] = useState(false);
    const [same, setSame] = useState<CompareRow[] | null>(null);
    const building = useRef<AbortController | null>(null);
    const { diff, view } = model;
    const { cells } = view;
    useEffect(() => () => building.current?.abort(), []);
    const showAll = (next: boolean) => {
        setAll(next);
        if (!next || same || building.current) return;
        const abort = new AbortController();
        building.current = abort;
        void sameRows(diff.same, abort.signal).then((rows) => rows && setSame(rows));
    };
    const rows = useMemo(
        () => (all && same ? view.changes.concat(same) : view.changes),
        [all, same, view.changes],
    );
    const columns = useMemo<GridColumnDef<CompareRow>[]>(
        () => [
            statusColumn<CompareRow>("change", {
                id: "change",
                header: text.change,
                size: 120,
                colors: { added: "success", removed: "error", before: "warning", after: "info" },
                labels: {
                    added: text.added,
                    removed: text.removed,
                    before: text.before,
                    after: text.after,
                    same: text.unchanged,
                },
            }),
            ...model.columns.map(
                (c) =>
                    ({
                        ...c,
                        meta: { ...c.meta, editable: false },
                    }) as GridColumnDef<CompareRow>,
            ),
        ],
        [model.columns, text],
    );
    const cellClass = useCallback(
        ({ row, field }: GridCellParams<CompareRow>) =>
            cells.has(\`\${row.key}|\${field}\`) ? "studio-diff-cell" : undefined,
        [cells],
    );
    const empty = !diff.added.length && !diff.removed.length && !diff.changed.length;

    return (
        <Stack sx={{ height: "100%", minHeight: 0, gap: 1 }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}
            >
                {empty ? (
                    <Chip size="small" label={text.noChanges} />
                ) : (
                    <>
                        <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            label={\`\${text.added}: \${text.num(diff.added.length)}\`}
                        />
                        <Chip
                            size="small"
                            color="error"
                            variant="outlined"
                            label={\`\${text.removed}: \${text.num(diff.removed.length)}\`}
                        />
                        <Chip
                            size="small"
                            color="info"
                            variant="outlined"
                            label={\`\${text.changed}: \${text.num(diff.changed.length)}\`}
                        />
                        {diff.changedCells !== diff.changed.length && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={\`\${text.changedCells}: \${text.num(diff.changedCells)}\`}
                            />
                        )}
                    </>
                )}
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={all ? "all" : "changes"}
                    onChange={(_, v: string | null) => v && showAll(v === "all")}
                    sx={{ ml: "auto" }}
                >
                    <ToggleButton value="changes">{text.onlyChanges}</ToggleButton>
                    <ToggleButton value="all">{text.allRows}</ToggleButton>
                </ToggleButtonGroup>
            </Stack>
            <Stack sx={{ flex: 1, minHeight: 0 }}>
                <Grid<CompareRow>
                    data={rows}
                    columns={columns}
                    getRowId={rowKey}
                    locale={text.grid}
                    height="100%"
                    features={FEATURES}
                    initialColumnPinning={PINNED}
                    rowClassName={rowClass}
                    getCellClassName={cellClass}
                    initialDensity="compact"
                    aria-label={title}
                />
            </Stack>
        </Stack>
    );
}
`;export{e as default};