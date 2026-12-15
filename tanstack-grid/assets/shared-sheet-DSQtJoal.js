var e=`import {
    Avatar,
    AvatarGroup,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Typography,
} from "@mui/material";
import { deepOrange, indigo, pink, teal } from "@mui/material/colors";
import {
    type JSX,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";

import Grid, {
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridCellDecoration,
    type GridCellParams,
    type GridColumnDef,
    type OnCellEditCommit,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import {
    type Activity,
    type Peer,
    type RemoteEdit,
    type RoomSnapshot,
    type SheetCell,
    SheetRoom,
} from "./room";
import {
    type BudgetLine,
    LINE_COUNT,
    lineTotal,
    makeLines,
    MONTH_TITLES,
    MONTHS,
    OWNERS,
    TEAMS,
} from "./sheetData";

const PEERS: readonly Peer[] = [
    { id: "ava", name: "Ava", color: pink[600] },
    { id: "ben", name: "Ben", color: teal[600] },
    { id: "chloe", name: "Chloe", color: indigo[500] },
];
const SELF_COLOR = deepOrange[600];

// The order the sheet shows them, for peers' cursor steps and ranges.
const FIELDS = ["item", "team", "owner", ...MONTHS] as const;
const FIELD_TITLES: Record<string, string> = {
    item: "Item",
    team: "Team",
    owner: "Owner",
    ...MONTH_TITLES,
};
const ACTIVITY = [
    { value: "paused", label: "Paused" },
    { value: "calm", label: "Calm" },
    { value: "busy", label: "Busy" },
    { value: "storm", label: "Storm" },
] as const;
const COLLISIONS = [
    { value: "rare", label: "Rare" },
    { value: "forced", label: "Forced" },
] as const;
const PINNING = { start: ["line", "item"], end: [] };
const money = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
const moneyText = new Intl.NumberFormat("en-US", money);

const ROW_IDS = Array.from({ length: LINE_COUNT }, (_, i) => \`L\${i + 1}\`);
const cellKey = (c: SheetCell) => \`\${c.rowId}\\u0000\${c.field}\`;
const rowIndexOf = (id: string) => Number(id.slice(1)) - 1;

/** Avatars of the peers whose cursor is in this column, next to its title. */
function ColumnHeader({
    room,
    field,
    title,
}: {
    room: SheetRoom;
    field: string;
    title: string;
}): JSX.Element {
    const peers = useSyncExternalStore(
        room.subscribe,
        () => room.getSnapshot().byColumn.get(field),
        () => undefined,
    );
    return (
        <Stack direction="row" useFlexGap sx={{ alignItems: "center", gap: 0.75 }}>
            <span>{title}</span>
            {peers && (
                <AvatarGroup
                    max={3}
                    sx={{ "& .MuiAvatar-root": { width: 18, height: 18, fontSize: 10 } }}
                >
                    {peers.map((p) => (
                        <Avatar key={p.id} alt={p.name} sx={{ bgcolor: p.color }}>
                            {p.name[0]}
                        </Avatar>
                    ))}
                </AvatarGroup>
            )}
        </Stack>
    );
}

const presenceHeader = (room: SheetRoom, field: string, title: string) => ({
    header: () => <ColumnHeader room={room} field={field} title={title} />,
    meta: { title },
});

const buildColumns = (room: SheetRoom): GridColumnDef<BudgetLine>[] => [
    numberColumn<BudgetLine>("line", { header: "Line", size: 70 }),
    textColumn<BudgetLine>("item", {
        size: 150,
        ...presenceHeader(room, "item", "Item"),
        meta: { title: "Item", editable: true },
    }),
    textColumn<BudgetLine>("team", {
        size: 120,
        ...presenceHeader(room, "team", "Team"),
        meta: { title: "Team", editable: true, editor: "select", editorOptions: TEAMS },
    }),
    textColumn<BudgetLine>("owner", {
        size: 110,
        ...presenceHeader(room, "owner", "Owner"),
        meta: { title: "Owner", editable: true, editor: "select", editorOptions: OWNERS },
    }),
    ...MONTHS.map((m) =>
        numberColumn<BudgetLine>(m, {
            size: 128,
            format: money,
            ...presenceHeader(room, m, MONTH_TITLES[m]),
            meta: { title: MONTH_TITLES[m], editable: true, footer: "sum" },
        }),
    ),
    numberColumn<BudgetLine>(lineTotal, {
        id: "total",
        header: "Total",
        size: 140,
        format: money,
        meta: { footer: "sum" },
    }),
];

/** What the peers show on cells: cursors with names, selected ranges, locks. */
const peerDecorations = (
    snapshot: RoomSnapshot,
    rowIds: readonly string[],
    changedMine: { cell: SheetCell; peer: Peer } | null,
): GridCellDecoration[] => {
    const marks: GridCellDecoration[] = [];
    for (const { peer, cursor, selection, editing } of snapshot.peers) {
        if (selection) {
            for (let r = selection.rowFrom; r <= selection.rowTo; r++)
                for (let c = selection.colFrom; c <= selection.colTo; c++)
                    marks.push({
                        id: rowIds[r],
                        field: FIELDS[c],
                        color: peer.color,
                        variant: "fill",
                    });
        }
        marks.push({
            id: cursor.rowId,
            field: cursor.field,
            color: peer.color,
            label: editing ? \`\${peer.name} editing\` : peer.name,
            description: editing ? "Locked" : undefined,
            className: editing ? "sheet-locked" : undefined,
        });
    }
    if (changedMine)
        marks.push({
            id: changedMine.cell.rowId,
            field: changedMine.cell.field,
            color: changedMine.peer.color,
            label: \`Changed by \${changedMine.peer.name}\`,
        });
    return marks;
};

interface Conflict {
    field: string;
    line: number;
    mine: number;
    theirs: number;
    peer: string;
    resolve: (keep: "mine" | "theirs") => void;
}

export default function SharedSheetDemo(): JSX.Element {
    const [lines, setLines] = useState(makeLines);
    const apiRef = useGridApiRef<BudgetLine>();
    const [activity, setActivity] = useState<Activity>("calm");
    const [collisions, setCollisions] = useState<"rare" | "forced">("rare");
    const [remoteEdits, setRemoteEdits] = useState(0);
    const [conflictCount, setConflictCount] = useState(0);
    const [conflict, setConflict] = useState<Conflict | null>(null);
    const [mine, setMine] = useState<SheetCell | null>(null);
    const [changedMine, setChangedMine] = useState<{ cell: SheetCell; peer: Peer } | null>(null);
    // The last peer that wrote each cell, for naming the other side of a conflict.
    const lastWriter = useRef(new Map<string, Peer>());
    const mineRef = useRef<SheetCell | null>(null);

    const apply = useCallback(
        (edits: RemoteEdit[]) => {
            setLines((prev) => {
                const next = prev.slice();
                for (const { cell, value } of edits) {
                    const i = rowIndexOf(cell.rowId);
                    next[i] = { ...next[i], [cell.field]: value };
                }
                return next;
            });
            for (const e of edits) {
                lastWriter.current.set(cellKey(e.cell), e.peer);
                const own = mineRef.current;
                if (own && cellKey(own) === cellKey(e.cell))
                    setChangedMine({ cell: own, peer: e.peer });
            }
            apiRef.current?.flashCells(
                edits.map((e) => ({ id: e.cell.rowId, field: e.cell.field })),
            );
            setRemoteEdits((n) => n + edits.length);
        },
        [apiRef],
    );
    // oxlint-disable-next-line react/refs -- the room calls \`apply\` from its timer, never in render
    const [room] = useState(() => new SheetRoom(PEERS, ROW_IDS, FIELDS, MONTHS, apply));
    useEffect(() => {
        room.start(activity);
        return () => room.stop();
    }, [room, activity]);
    useEffect(() => room.setForced(collisions === "forced"), [room, collisions]);

    const snapshot = useSyncExternalStore(room.subscribe, room.getSnapshot, room.getSnapshot);
    const decorations = useMemo(
        () => peerDecorations(snapshot, ROW_IDS, changedMine),
        [snapshot, changedMine],
    );
    const columns = useMemo(() => buildColumns(room), [room]);

    const isCellEditable = useCallback(
        ({ rowId, field }: GridCellParams<BudgetLine>) => !room.lockedBy(rowId, field),
        [room],
    );
    const onCellEditStart = useCallback(
        ({ rowId, field }: GridCellParams<BudgetLine>) => {
            const cell = { rowId, field };
            mineRef.current = cell;
            setMine(cell);
            setChangedMine(null);
            room.setMine(cell);
        },
        [room],
    );
    const onCellEditStop = useCallback(() => {
        mineRef.current = null;
        setMine(null);
        setChangedMine(null);
        room.setMine(null);
    }, [room]);

    const write = useCallback((rowId: string, field: string, value: unknown) => {
        setLines((prev) => {
            const next = prev.slice();
            const i = rowIndexOf(rowId);
            next[i] = { ...next[i], [field]: value };
            return next;
        });
    }, []);

    const onCellEditCommit = useCallback<OnCellEditCommit<BudgetLine>>(
        ({ rowId, columnId, value, previous, row }) => {
            setChangedMine(null);
            const theirs = row[columnId as keyof BudgetLine];
            if (theirs === previous) {
                write(rowId, columnId, value);
                return;
            }
            // Someone wrote this cell while it was open here: ask which value stays.
            const peer = lastWriter.current.get(cellKey({ rowId, field: columnId }));
            setConflictCount((n) => n + 1);
            return new Promise<void | false>((done) => {
                setConflict({
                    field: FIELD_TITLES[columnId] ?? columnId,
                    line: row.line,
                    mine: Number(value),
                    theirs: Number(theirs),
                    peer: peer?.name ?? "Other user",
                    resolve: (keep) => {
                        setConflict(null);
                        if (keep === "theirs") {
                            done(false);
                            return;
                        }
                        write(rowId, columnId, value);
                        done();
                    },
                });
            });
        },
        [write],
    );

    return (
        <Box>
            <ControlBar>
                <Stack direction="row" useFlexGap sx={{ alignItems: "center", gap: 1 }}>
                    <Avatar sx={{ width: 24, height: 24, fontSize: 12, bgcolor: SELF_COLOR }}>
                        Y
                    </Avatar>
                    <Typography variant="body2">You</Typography>
                    {PEERS.map((p) => (
                        <Stack
                            key={p.id}
                            direction="row"
                            useFlexGap
                            sx={{ alignItems: "center", gap: 0.5 }}
                        >
                            <Avatar sx={{ width: 24, height: 24, fontSize: 12, bgcolor: p.color }}>
                                {p.name[0]}
                            </Avatar>
                            <Typography variant="body2">{p.name}</Typography>
                        </Stack>
                    ))}
                </Stack>
                <Choices
                    label="Activity"
                    value={activity}
                    options={ACTIVITY}
                    onChange={setActivity}
                />
                <Choices
                    label="Collisions"
                    value={collisions}
                    options={COLLISIONS}
                    onChange={setCollisions}
                />
                <ValueRow label="Remote edits" value={remoteEdits} />
                <ValueRow label="Conflicts" value={conflictCount} />
                <ValueRow
                    label="Editing"
                    value={
                        mine
                            ? \`Line \${rowIndexOf(mine.rowId) + 1}, \${FIELD_TITLES[mine.field]}\`
                            : "None"
                    }
                />
            </ControlBar>
            <Grid<BudgetLine>
                data={lines}
                columns={columns}
                getRowId={(l) => l.id}
                apiRef={apiRef}
                height={560}
                cellDecorations={decorations}
                isCellEditable={isCellEditable}
                onCellEditStart={onCellEditStart}
                onCellEditStop={onCellEditStop}
                onCellEditCommit={onCellEditCommit}
                initialColumnPinning={PINNING}
                features={{ pagination: false, selectionColumn: false, groupingZone: false }}
                aria-label="Shared budget sheet"
            />
            <Dialog open={!!conflict} onClose={() => conflict?.resolve("theirs")}>
                {conflict && (
                    <>
                        <DialogTitle>Edit conflict</DialogTitle>
                        <DialogContent>
                            <Box
                                component="dl"
                                sx={{
                                    display: "grid",
                                    gridTemplateColumns: "auto auto",
                                    columnGap: 3,
                                    rowGap: 0.5,
                                    m: 0,
                                    "& dd": { m: 0, textAlign: "end" },
                                }}
                            >
                                <dt>Cell</dt>
                                <dd>
                                    Line {conflict.line}, {conflict.field}
                                </dd>
                                <dt>Yours</dt>
                                <dd>{moneyText.format(conflict.mine)}</dd>
                                <dt>{conflict.peer}</dt>
                                <dd>{moneyText.format(conflict.theirs)}</dd>
                            </Box>
                        </DialogContent>
                        <DialogActions>
                            <Button onClick={() => conflict.resolve("theirs")}>
                                Keep {conflict.peer}&apos;s
                            </Button>
                            <Button variant="contained" onClick={() => conflict.resolve("mine")}>
                                Keep yours
                            </Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>
        </Box>
    );
}
`;export{e as default};