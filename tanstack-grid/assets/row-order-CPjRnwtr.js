var e=`import { Box, FormControlLabel, Switch } from "@mui/material";
import { useMemo, useState, type JSX } from "react";

import {
    Grid,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridFullWidthRowParams,
    type GridRow,
    type GridRowOrderChangeParams,
    type GridRowReorderableParams,
    type GridRowsTransferParams,
} from "../../../index";
import { pick, rowsParam, seededRandom } from "../../data/d3-random";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";

interface Track {
    id: string;
    title: string;
    artist: string;
    genre: string;
    seconds: number;
    /** A side divider: one row across every column. */
    side?: boolean;
}

const WORDS = ["Night", "River", "Gold", "Echo", "Summer", "Glass", "Paper", "Neon", "Slow"];
const NOUNS = ["Drive", "Lights", "Hearts", "Road", "Rain", "Dreams", "Fire", "Waves"];
const ARTISTS = ["Mira Vale", "The Lanterns", "Oskar Lind", "Blue Harbor", "Nova Ray", "Kite"];
const GENRES = ["Pop", "Rock", "Jazz", "Electronic", "Folk", "Soul"];

const makeTracks = (n: number): Track[] => {
    const random = seededRandom(11);
    return Array.from({ length: n }, (_, i) => ({
        id: \`t\${i}\`,
        title: \`\${pick(random, WORDS)} \${pick(random, NOUNS)}\`,
        artist: pick(random, ARTISTS),
        genre: pick(random, GENRES),
        seconds: 120 + Math.floor(random() * 240),
    }));
};

const SIZES = [
    { value: 50, label: "50" },
    { value: 100_000, label: "100,000" },
] as const;
type Size = (typeof SIZES)[number]["value"];

const minutes = (s: number) => \`\${Math.floor(s / 60)}:\${String(s % 60).padStart(2, "0")}\`;

const columns: GridColumnDef<Track>[] = [
    textColumn<Track>("title", { size: 200 }),
    textColumn<Track>("artist", { size: 160 }),
    // Editable, so a drop into another genre's group changes it (with undo).
    textColumn<Track>("genre", { size: 120, meta: { editable: true } }),
    numberColumn<Track>("seconds", {
        header: "Length",
        size: 100,
        aggregationFn: "sum",
        cell: (c) => minutes(c.getValue()),
    }),
];

const trackId = (t: Track) => t.id;
const FEATURES = { selectionColumn: false, pagination: false } as const;

const divider = (id: string, title: string): Track => ({
    id,
    title,
    artist: "",
    genre: "",
    seconds: 0,
    side: true,
});
/** The playlist split into Side A and Side B by full-width divider rows. */
const withSides = (tracks: Track[]): Track[] => {
    const half = Math.ceil(tracks.length / 2);
    return [
        divider("side-a", "Side A"),
        ...tracks.slice(0, half),
        divider("side-b", "Side B"),
        ...tracks.slice(half),
    ];
};
const isSide = (row: GridRow<Track>) => !!row.original.side;
const renderSide = ({ row }: GridFullWidthRowParams<Track>) => (
    <Box component="strong" sx={{ letterSpacing: "0.04em" }}>
        {row.title}
    </Box>
);
// Jazz tracks keep their place; dividers have no handle to drag.
const notJazz = ({ row }: GridRowReorderableParams<Track>) => row.genre !== "Jazz";

/** \`rows\` after a move \`onRowOrderChange\` reports: the moved rows land together at \`targetIndex\`. */
const applyMove = <R,>(rows: R[], { oldIndexes, targetIndex }: GridRowOrderChangeParams) => {
    const moved = new Set(oldIndexes);
    const out = rows.filter((_, i) => !moved.has(i));
    out.splice(targetIndex, 0, ...[...moved].sort((a, b) => a - b).map((i) => rows[i]));
    return out;
};

/** A list after rows left it or reached it through \`rowTransfer\`. */
const applyTransfer = <R extends { id: string }>(rows: R[], p: GridRowsTransferParams<R>) => {
    if (p.direction === "out") {
        const gone = new Set(p.rowIds);
        return rows.filter((r) => !gone.has(r.id));
    }
    const out = rows.slice();
    out.splice(p.targetIndex, 0, ...p.rows);
    return out;
};

const GENRE = ["genre"];
const QUEUE_FEATURES = { ...FEATURES, toolbar: false } as const;
const NO_GROUPS: string[] = [];

export default function RowOrderDemo(): JSX.Element {
    const [size, setSize] = useState<Size>(() => (rowsParam(50) > 50 ? 100_000 : 50));
    const [tracks, setTracks] = useState(() => makeTracks(size));
    const [queue, setQueue] = useState<Track[]>([]);
    const [lastMove, setLastMove] = useState("None");
    const [sides, setSides] = useState(false);
    const [lockJazz, setLockJazz] = useState(false);
    const [grouping, setGrouping] = useState(NO_GROUPS);
    const [animate, setAnimate] = useState(true);
    const resize = (next: Size) => {
        setSize(next);
        setTracks(makeTracks(next));
        setQueue([]);
        setLastMove("None");
    };
    const onRowOrderChange = (move: GridRowOrderChangeParams) => {
        const { rowId, rowIds, oldIndex, targetIndex } = move;
        const track = tracks.find((t) => t.id === rowId);
        const what = rowIds.length > 1 ? \`\${rowIds.length} tracks\` : (track?.title ?? rowId);
        setLastMove(\`\${what}: \${oldIndex + 1} to \${targetIndex + 1}\`);
        // With Sides on, indexes count the dividers: the grid keeps that order itself.
        if (!sides) setTracks((rows) => applyMove(rows, move));
    };
    const onTransfer =
        (set: typeof setTracks, name: string) => (p: GridRowsTransferParams<Track>) => {
            set((rows) => applyTransfer(rows, p));
            if (p.direction === "in") setLastMove(\`\${p.rowIds.length} to \${name}\`);
        };
    const shown = useMemo(() => (sides ? withSides(tracks) : tracks), [sides, tracks]);
    return (
        <Box>
            <ControlBar>
                <Choices label="Tracks" value={size} options={SIZES} onChange={resize} />
                <FormControlLabel
                    control={<Switch checked={sides} onChange={(_, on) => setSides(on)} />}
                    label="Sides"
                />
                <FormControlLabel
                    control={<Switch checked={lockJazz} onChange={(_, on) => setLockJazz(on)} />}
                    label="Lock Jazz"
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={grouping.length > 0}
                            onChange={(_, on) => setGrouping(on ? GENRE : NO_GROUPS)}
                        />
                    }
                    label="By genre"
                />
                <FormControlLabel
                    control={<Switch checked={animate} onChange={(_, on) => setAnimate(on)} />}
                    label="Animate"
                />
                <ValueRow label="Last move" value={lastMove} />
            </ControlBar>
            <Grid
                key={\`\${size}\${sides}\`}
                data={shown}
                isFullWidthRow={sides ? isSide : undefined}
                renderFullWidthRow={renderSide}
                isRowReorderable={lockJazz ? notJazz : undefined}
                columns={columns}
                getRowId={trackId}
                rowReordering
                // Grouped leaf rows indent their first cell, which the number column would be.
                rowNumbers
                onRowOrderChange={onRowOrderChange}
                grouping={grouping}
                onGroupingChange={setGrouping}
                initialExpanded={true}
                groupRowsSticky
                animateRows={animate}
                onCellEditCommit={({ rowId, value }) =>
                    setTracks((rows) =>
                        rows.map((t) => (t.id === rowId ? { ...t, genre: String(value) } : t)),
                    )
                }
                rowTransfer={!sides}
                onRowsTransfer={onTransfer(setTracks, "playlist")}
                features={FEATURES}
                height={sides ? 520 : 380}
            />
            {!sides && (
                <Box sx={{ mt: 2 }}>
                    <Box component="h3" sx={{ typography: "subtitle2", m: 0, mb: 1 }}>
                        Up next
                    </Box>
                    <Grid
                        data={queue}
                        columns={columns}
                        getRowId={trackId}
                        rowTransfer
                        onRowsTransfer={onTransfer(setQueue, "Up next")}
                        onRowOrderChange={(move) => setQueue((rows) => applyMove(rows, move))}
                        animateRows={animate}
                        features={QUEUE_FEATURES}
                        height={200}
                    />
                </Box>
            )}
        </Box>
    );
}
`;export{e as default};