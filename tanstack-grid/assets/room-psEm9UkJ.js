var e=`import { seededRandom } from "../../data/d3-random";

export interface Peer {
    id: string;
    name: string;
    color: string;
}

export interface SheetCell {
    rowId: string;
    field: string;
}

/** A block of cells by row and column position. */
export interface PeerRange {
    rowFrom: number;
    rowTo: number;
    colFrom: number;
    colTo: number;
}

export interface PeerState {
    peer: Peer;
    cursor: SheetCell;
    selection: PeerRange | null;
    /** A cell this peer holds a lock on while typing. */
    editing: SheetCell | null;
}

export interface RemoteEdit {
    peer: Peer;
    cell: SheetCell;
    value: number;
}

export type Activity = "paused" | "calm" | "busy" | "storm";

// Ms between ticks, ticks a peer types before its edit lands.
const PACE: Record<Exclude<Activity, "paused">, { tick: number; typing: number }> = {
    calm: { tick: 700, typing: 2 },
    busy: { tick: 150, typing: 6 },
    storm: { tick: 30, typing: 10 },
};
// Peers stay near the top so their cursors are on screen; now and then one jumps far.
const NEAR_ROWS = 10;
const FORCED_DELAY_MS = 900;

export interface RoomSnapshot {
    peers: readonly PeerState[];
    /** Peers whose cursor is in each column; an array keeps its identity while unchanged. */
    byColumn: ReadonlyMap<string, readonly Peer[]>;
}

interface Typing {
    cell: SheetCell;
    ticksLeft: number;
}

/**
 * Other people in the sheet, simulated: cursors move, ranges get selected, cells are locked
 * while typed in and their values land a moment later. Edits respect the local lock unless
 * forced (\`setForced\`), which makes a peer write into the cell being edited here.
 */
export class SheetRoom {
    private readonly random = seededRandom(99);
    private states: PeerState[];
    private readonly typing = new Map<string, Typing>();
    private readonly listeners = new Set<() => void>();
    private snapshot: RoomSnapshot;
    private timer: ReturnType<typeof setInterval> | undefined;
    private forcedTimer: ReturnType<typeof setTimeout> | undefined;
    private mine: SheetCell | null = null;
    private activity: Exclude<Activity, "paused"> = "calm";
    private forced = false;

    setForced(forced: boolean) {
        this.forced = forced;
    }

    constructor(
        peers: readonly Peer[],
        private readonly rowIds: readonly string[],
        private readonly fields: readonly string[],
        private readonly editable: readonly string[],
        private readonly apply: (edits: RemoteEdit[]) => void,
    ) {
        this.states = peers.map((peer, i) => ({
            peer,
            cursor: { rowId: rowIds[2 + i * 4], field: editable[i * 3] },
            selection: null,
            editing: null,
        }));
        this.snapshot = this.build(new Map());
        this.rowIndex = new Map(rowIds.map((id, i) => [id, i]));
    }

    private readonly rowIndex: ReadonlyMap<string, number>;

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    getSnapshot = (): RoomSnapshot => this.snapshot;

    /** Paused: everyone stays where they are, locks included; a forced edit still lands. */
    start(activity: Activity) {
        clearInterval(this.timer);
        this.timer = undefined;
        if (activity === "paused") return;
        this.activity = activity;
        this.timer = setInterval(() => this.tick(), PACE[activity].tick);
    }

    stop() {
        clearInterval(this.timer);
        clearTimeout(this.forcedTimer);
        this.timer = undefined;
    }

    /** The cell being edited here; peers keep out of it. */
    setMine(cell: SheetCell | null) {
        this.mine = cell;
        clearTimeout(this.forcedTimer);
        if (!cell || !this.forced) return;
        this.forcedTimer = setTimeout(() => {
            if (this.mine?.rowId !== cell.rowId || this.mine.field !== cell.field) return;
            const writer = this.states[0];
            writer.cursor = cell;
            this.apply([{ peer: writer.peer, cell, value: this.amount() }]);
            this.publish();
        }, FORCED_DELAY_MS);
    }

    /** The peer typing in a cell, or null. */
    lockedBy(rowId: string, field: string): Peer | null {
        for (const s of this.states)
            if (s.editing && s.editing.rowId === rowId && s.editing.field === field) return s.peer;
        return null;
    }

    private amount() {
        return Math.round(this.random() * 40) * 50;
    }

    private isMine(cell: SheetCell) {
        return this.mine?.rowId === cell.rowId && this.mine.field === cell.field;
    }

    private tick() {
        const r = this.random;
        const edits: RemoteEdit[] = [];
        const typingTicks = PACE[this.activity].typing;
        this.states = this.states.map((s) => {
            const typing = this.typing.get(s.peer.id);
            if (typing) {
                if (--typing.ticksLeft > 0) return s;
                this.typing.delete(s.peer.id);
                if (!this.isMine(typing.cell))
                    edits.push({ peer: s.peer, cell: typing.cell, value: this.amount() });
                return { ...s, editing: null };
            }
            const roll = r();
            if (roll < 0.55) return { ...s, cursor: this.step(s.cursor) };
            if (roll < 0.7) return { ...s, selection: this.rangeAt(s.cursor) };
            if (roll < 0.75) return { ...s, selection: null };
            const cell = {
                ...s.cursor,
                field: this.editable[Math.floor(r() * this.editable.length)],
            };
            if (this.isMine(cell) || this.lockedBy(cell.rowId, cell.field)) return s;
            this.typing.set(s.peer.id, { cell, ticksLeft: typingTicks });
            return { ...s, cursor: cell, selection: null, editing: cell };
        });
        if (edits.length > 0) this.apply(edits);
        this.publish();
    }

    private step(from: SheetCell): SheetCell {
        const r = this.random;
        if (r() < 0.01) {
            return {
                rowId: this.rowIds[Math.floor(r() * this.rowIds.length)],
                field: from.field,
            };
        }
        const row = this.rowIndex.get(from.rowId) ?? 0;
        const col = Math.max(0, this.fields.indexOf(from.field));
        const nextRow = row >= NEAR_ROWS ? row - 1 : Math.max(0, row + Math.round(r() * 2 - 1));
        const nextCol = Math.min(
            this.fields.length - 1,
            Math.max(0, col + Math.round(r() * 2 - 1)),
        );
        return { rowId: this.rowIds[nextRow], field: this.fields[nextCol] };
    }

    private rangeAt(cursor: SheetCell): PeerRange {
        const r = this.random;
        const row = this.rowIndex.get(cursor.rowId) ?? 0;
        const col = Math.max(0, this.fields.indexOf(cursor.field));
        return {
            rowFrom: row,
            rowTo: Math.min(this.rowIds.length - 1, row + 1 + Math.floor(r() * 3)),
            colFrom: col,
            colTo: Math.min(this.fields.length - 1, col + 1 + Math.floor(r() * 2)),
        };
    }

    private publish() {
        this.snapshot = this.build(this.snapshot.byColumn);
        for (const listener of this.listeners) listener();
    }

    private build(previous: ReadonlyMap<string, readonly Peer[]>): RoomSnapshot {
        const byColumn = new Map<string, Peer[]>();
        for (const s of this.states) {
            const at = byColumn.get(s.cursor.field);
            if (at) at.push(s.peer);
            else byColumn.set(s.cursor.field, [s.peer]);
        }
        const kept = new Map<string, readonly Peer[]>();
        for (const [field, peers] of byColumn) {
            const was = previous.get(field);
            kept.set(
                field,
                was && was.length === peers.length && was.every((p, i) => p === peers[i])
                    ? was
                    : peers,
            );
        }
        return { peers: this.states, byColumn: kept };
    }
}
`;export{e as default};