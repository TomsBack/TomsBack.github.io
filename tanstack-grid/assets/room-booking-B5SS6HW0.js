var e=`import EventRepeatIcon from "@mui/icons-material/EventRepeat";
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Paper,
    Snackbar,
    Stack,
    Switch,
    TextField,
    Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import Grid, {
    createGridColumnHelper,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridCellRange,
    type GridCellRangeChangeDetails,
    type GridCellSpanParams,
    type GridColumnDef,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import {
    addDays,
    dayKey,
    onDay,
    overlaps,
    parseDay,
    ROOMS,
    SLOT_COUNT,
    seededDay,
    seededSeries,
    slotLabel,
    timeRange,
    type Booking,
    type RoomRow,
} from "./bookings";
import "./roomBooking.css";

const SLOT_PREFIX = "t";
const slotOf = (field: string) =>
    field.startsWith(SLOT_PREFIX) ? Number(field.slice(SLOT_PREFIX.length)) : -1;
const slotField = (slot: number) => \`\${SLOT_PREFIX}\${slot}\`;

interface Preview {
    room: string;
    start: number;
    length: number;
    /** The booking that clashes, if any. */
    clash?: Booking;
    /** Set while a booking moves. */
    moving?: Booking;
}

interface Drag {
    /** The slot under the pointer minus the booking's start. */
    slot: number;
    booking: Booking;
    moved: boolean;
}

interface Draft {
    room: string;
    start: number;
    length: number;
    title: string;
    weekly: boolean;
}

interface Store {
    series: Booking[];
    /** Seeded one-offs moved (a booking) or deleted (null). */
    overrides: Record<string, Booking | null>;
    created: Booking[];
}

const dayParam = () => {
    const day = new URLSearchParams(globalThis.location?.search ?? "").get("day");
    return day && /^\\d{4}-\\d{2}-\\d{2}$/.test(day) ? day : null;
};

const YOU = "You";
const roomName = (id: string) => ROOMS.find((r) => r.id === id)?.name ?? id;

const dayBookings = (store: Store, day: string): Booking[] => {
    const series = store.series.filter((b) => onDay(b, day));
    const seeded = seededDay(day)
        .map((b) => (b.id in store.overrides ? store.overrides[b.id] : b))
        .filter((b): b is Booking => !!b)
        // A weekly booking keeps its slot.
        .filter((b) => !series.some((s) => s.room === b.room && overlaps(s, b)));
    return [...series, ...seeded, ...store.created.filter((b) => onDay(b, day))];
};

const sameSlots = (a: RoomRow, b: RoomRow) =>
    a.selected === b.selected &&
    a.preview?.start === b.preview?.start &&
    a.preview?.length === b.preview?.length &&
    a.preview?.conflict === b.preview?.conflict &&
    a.slots.every((s, i) => s === b.slots[i]);

// Booking cells cover their slots; a moved booking's preview does too, unless it clashes.
const getCellMerge = ({ row, field }: GridCellSpanParams<RoomRow>) => {
    const slot = slotOf(field);
    if (slot < 0) return null;
    const p = row.preview;
    if (p && !p.conflict && p.start === slot) return { colSpan: p.length };
    const b = row.slots[slot];
    return b && b.start === slot && b.length > 1 ? { colSpan: b.length } : null;
};

/** Your bookings' slots: you cannot be in two rooms at once. */
const busySlots = (bookings: readonly Booking[]) => {
    const out = new Set<number>();
    for (const b of bookings)
        if (b.owner === YOU) for (let s = b.start; s < b.start + b.length; s++) out.add(s);
    return out;
};

function SlotCell({ row, slot }: { row: RoomRow; slot: number }) {
    const p = row.preview;
    if (p && !p.conflict && p.start === slot)
        return (
            <div className="rb-booking rb-ghost">
                <span className="rb-time">{timeRange(p.start, p.length)}</span>
            </div>
        );
    const b = row.slots[slot];
    if (!b || b.start !== slot) return null;
    return (
        <div
            className={\`rb-booking\${b.weekly ? " rb-weekly" : ""}\${b.id === row.selected ? " rb-selected" : ""}\`}
        >
            <span className="rb-title">
                {b.weekly && <EventRepeatIcon className="rb-repeat" aria-label="Weekly" />}
                {b.title}
            </span>
            <span className="rb-time">{timeRange(b.start, b.length)}</span>
        </div>
    );
}

const helper = createGridColumnHelper<RoomRow>();
const ON_THE_HOUR = () => ":00";
const HALF_PAST = () => ":30";
const COLUMNS: GridColumnDef<RoomRow>[] = [
    textColumn<RoomRow>("name", {
        header: "Room",
        size: 130,
        enableSorting: true,
        cell: ({ row }) => (
            <span className="rb-room">
                <strong>{row.original.name}</strong>
                <span className="rb-floor">Floor {row.original.floor}</span>
            </span>
        ),
    }),
    numberColumn<RoomRow>("seats", { header: "Seats", size: 76 }),
    // One header group per hour over its two half-hour slots.
    ...Array.from({ length: SLOT_COUNT / 2 }, (_, hour) =>
        helper.group({
            id: \`h\${hour}\`,
            header: slotLabel(hour * 2),
            columns: [hour * 2, hour * 2 + 1].map((slot) =>
                textColumn<RoomRow>((r) => r.slots[slot]?.title ?? "", {
                    id: slotField(slot),
                    // Shown as the minutes; menus, export and screen readers read the full time.
                    header: slot % 2 ? HALF_PAST : ON_THE_HOUR,
                    meta: { title: slotLabel(slot) },
                    size: 64,
                    enableSorting: false,
                    enableColumnFilter: false,
                    enableResizing: false,
                    enableHiding: false,
                    enablePinning: false,
                    enableGrouping: false,
                    cell: ({ row }) => <SlotCell row={row.original} slot={slot} />,
                }),
            ),
        }),
    ),
];

const FEATURES = {
    pagination: false,
    groupingZone: false,
    columnReorder: false,
    selectionColumn: false,
    toolbar: false,
};
const PINNING = { start: ["name", "seats"], end: [] };
const NO_SELECT = () => false;
const CELL_SELECTION = { fillHandle: false };
const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
});

export default function RoomBookingDemo(): JSX.Element {
    // \`?day=2027-03-01\` pins the day, so the e2e spec sees the same bookings every run.
    const [today] = useState(() => dayParam() ?? dayKey(new Date()));
    const [day, setDay] = useState(today);
    const [store, setStore] = useState<Store>(() => ({
        series: seededSeries(today),
        overrides: {},
        created: [],
    }));
    const [preview, setPreview] = useState<Preview | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const apiRef = useGridApiRef<RoomRow>();

    const bookings = useMemo(() => dayBookings(store, day), [store, day]);
    const busy = useMemo(() => busySlots(bookings), [bookings]);
    const selected = bookings.find((b) => b.id === selectedId) ?? null;

    // Rooms whose slots did not change keep their row object, so only changed rows render again.
    const [rowCache] = useState(() => new Map<string, RoomRow>());
    const rows = useMemo(() => {
        const byRoom = new Map<string, (Booking | undefined)[]>();
        for (const room of ROOMS) byRoom.set(room.id, Array(SLOT_COUNT).fill(undefined));
        for (const b of bookings) {
            if (preview?.moving?.id === b.id) continue;
            const slots = byRoom.get(b.room)!;
            for (let s = b.start; s < b.start + b.length; s++) slots[s] = b;
        }
        return ROOMS.map((room) => {
            const slots = byRoom.get(room.id)!;
            const next: RoomRow = {
                ...room,
                slots,
                selected: slots.some((b) => b?.id === selectedId) ? selectedId! : undefined,
                preview:
                    preview?.room === room.id
                        ? {
                              start: preview.start,
                              length: preview.length,
                              conflict: !!preview.clash,
                          }
                        : undefined,
            };
            const prev = rowCache.get(room.id);
            if (prev && sameSlots(prev, next)) return prev;
            rowCache.set(room.id, next);
            return next;
        });
    }, [bookings, preview, selectedId, rowCache]);
    const rowsById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
    // Ranges count rows in display order: a sort by room or seats changes which room an index is.
    const rowAt = useCallback(
        (index: number) => rowsById.get(apiRef.current?.getSortedRowIds()[index] ?? ""),
        [rowsById, apiRef],
    );

    // Free slots while you are booked elsewhere. The rows of other rooms do not change, so a new
    // booking restyles their cells through \`refreshCells\`.
    const getCellClassName = useCallback(
        ({ row, field }: { row: RoomRow; field: string }) => {
            const p = row.preview;
            const slot = slotOf(field);
            if (slot < 0) return undefined;
            if (p?.conflict && slot >= p.start && slot < p.start + p.length)
                return "rb-slot rb-clash";
            return busy.has(slot) && !row.slots[slot] ? "rb-slot rb-busy" : "rb-slot";
        },
        [busy],
    );
    const shownBusy = useRef(busy);
    useEffect(() => {
        const before = shownBusy.current;
        shownBusy.current = busy;
        const changed: string[] = [];
        for (let s = 0; s < SLOT_COUNT; s++)
            if (before.has(s) !== busy.has(s)) changed.push(slotField(s));
        if (changed.length) apiRef.current?.refreshCells({ fields: changed });
    }, [busy, apiRef]);

    const clashOf = useCallback(
        (room: string, start: number, length: number, except?: string) =>
            bookings.find(
                (b) => b.room === room && b.id !== except && overlaps(b, { start, length }),
            ),
        [bookings],
    );

    const save = useCallback(
        (b: Booking) =>
            setStore((s) => {
                if (b.weekly && s.series.some((x) => x.id === b.id))
                    return { ...s, series: s.series.map((x) => (x.id === b.id ? b : x)) };
                if (s.created.some((x) => x.id === b.id))
                    return { ...s, created: s.created.map((x) => (x.id === b.id ? b : x)) };
                return { ...s, overrides: { ...s.overrides, [b.id]: b } };
            }),
        [],
    );
    const remove = useCallback((b: Booking) => {
        setStore((s) => ({
            series: s.series.filter((x) => x.id !== b.id),
            created: s.created.filter((x) => x.id !== b.id),
            overrides:
                b.id in s.overrides || !b.weekly ? { ...s.overrides, [b.id]: null } : s.overrides,
        }));
        setSelectedId(null);
        setMessage(\`Deleted: \${b.title}\`);
    }, []);

    // A press on a booking moves it; a drag over free slots is the grid's cell range.
    const drag = useRef<Drag | null>(null);
    const previewRef = useRef<Preview | null>(null);
    const place = useCallback((next: Preview | null) => {
        const prev = previewRef.current;
        if (
            prev &&
            next &&
            prev.room === next.room &&
            prev.start === next.start &&
            prev.length === next.length
        )
            return;
        previewRef.current = next;
        setPreview(next);
    }, []);

    useEffect(() => {
        // Near an edge the body scrolls; each scroll looks again under the resting pointer.
        let pointer: { clientX: number; clientY: number } | null = null;
        const onMove = (event: { clientX: number; clientY: number }) => {
            const d = drag.current;
            if (!d) return;
            pointer = { clientX: event.clientX, clientY: event.clientY };
            apiRef.current?.autoScrollAt(event.clientX, event.clientY);
            const hit = apiRef.current?.getCellFromPoint(event.clientX, event.clientY);
            const slot = hit ? slotOf(hit.field) : -1;
            if (!hit || slot < 0) return;
            const b = d.booking;
            const start = Math.max(0, Math.min(SLOT_COUNT - b.length, slot - d.slot));
            if (start !== b.start || hit.id !== b.room) d.moved = true;
            if (!d.moved) return;
            place({
                room: hit.id,
                start,
                length: b.length,
                clash: clashOf(hit.id, start, b.length, b.id),
                moving: b,
            });
        };
        const onScroll = () => {
            if (pointer) onMove(pointer);
        };
        const finish = (cancel: boolean) => {
            const d = drag.current;
            const p = previewRef.current;
            drag.current = null;
            pointer = null;
            apiRef.current?.stopAutoScroll();
            place(null);
            if (!d || cancel) return;
            const b = d.booking;
            if (!d.moved || !p) {
                setSelectedId(b.id);
                apiRef.current?.setCellFocus(b.room, slotField(b.start));
                return;
            }
            if (p.clash) return setMessage(\`Overlaps \${p.clash.title}\`);
            save({ ...b, room: p.room, start: p.start });
            setSelectedId(b.id);
            apiRef.current?.setCellFocus(p.room, slotField(p.start));
            setMessage(\`Moved: \${b.title}, \${roomName(p.room)} \${timeRange(p.start, b.length)}\`);
        };
        const onUp = () => finish(false);
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape" && drag.current) finish(true);
        };
        const container = apiRef.current?.container;
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        window.addEventListener("keydown", onKey);
        container?.addEventListener("scroll", onScroll);
        return () => {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
            window.removeEventListener("keydown", onKey);
            container?.removeEventListener("scroll", onScroll);
        };
    }, [apiRef, clashOf, place, save]);

    const onCellMouseDown = useCallback(
        (params: { row: RoomRow; field: string; rowId: string }, event: MouseEvent) => {
            const slot = slotOf(params.field);
            const b = slot < 0 ? undefined : params.row.slots[slot];
            if (event.button !== 0 || !b) return;
            // The grid neither selects nor focuses: the press is ours.
            event.preventDefault();
            const hit = apiRef.current?.getCellFromPoint(event.clientX, event.clientY);
            const grab = hit ? slotOf(hit.field) - b.start : 0;
            drag.current = { slot: grab, booking: b, moved: false };
        },
        [apiRef],
    );

    // A range stays on one room's free slots: it stops at the first booking in its way.
    const isCellRangeSelectable = useCallback(
        (range: GridCellRange): GridCellRange | boolean => {
            const row = rowAt(range.start.rowIndex);
            const from = slotOf(range.start.columnId);
            if (!row || from < 0 || row.slots[from]) return false;
            const to = Math.max(0, slotOf(range.end.columnId));
            const step = to >= from ? 1 : -1;
            let last = from;
            while (last !== to && !row.slots[last + step]) last += step;
            return {
                start: range.start,
                end: { rowIndex: range.start.rowIndex, columnId: slotField(last) },
            };
        },
        [rowAt],
    );
    const draftOf = useCallback(
        (range: GridCellRange): Draft | null => {
            const row = rowAt(range.start.rowIndex);
            const a = slotOf(range.start.columnId);
            const b = slotOf(range.end.columnId);
            if (!row || a < 0 || b < 0) return null;
            const start = Math.min(a, b);
            return {
                room: row.id,
                start,
                length: Math.abs(b - a) + 1,
                title: "Meeting",
                weekly: false,
            };
        },
        [rowAt],
    );
    // A drag over free slots opens the booking dialog when the button comes up.
    const dragging = useRef(false);
    const onCellRangeSelectionChange = useCallback(
        (range: GridCellRange | null, details: GridCellRangeChangeDetails) => {
            const ended = dragging.current && !details.dragging;
            dragging.current = details.dragging;
            const next = ended && range ? draftOf(range) : null;
            if (!next) return;
            setSelectedId(null);
            setDraft(next);
        },
        [draftOf],
    );

    const onCellKeyDown = useCallback(
        (params: { row: RoomRow; field: string; rowId: string }, event: KeyboardEvent) => {
            const slot = slotOf(params.field);
            if (slot < 0) return;
            const b = params.row.slots[slot];
            if (event.key === "Enter" && !b) {
                event.preventDefault();
                // Shift+arrows grew a range from here: Enter books all of it.
                const range = apiRef.current?.getCellSelectionModel().at(-1);
                const ranged = range && draftOf(range);
                const own =
                    ranged &&
                    ranged.room === params.rowId &&
                    slot >= ranged.start &&
                    slot < ranged.start + ranged.length;
                setDraft(
                    own
                        ? ranged
                        : {
                              room: params.rowId,
                              start: slot,
                              length: 1,
                              title: "Meeting",
                              weekly: false,
                          },
                );
            } else if (event.key === "Enter" && b) {
                event.preventDefault();
                setSelectedId(b.id);
            } else if ((event.key === "Delete" || event.key === "Backspace") && b) {
                event.preventDefault();
                remove(b);
            }
        },
        [apiRef, draftOf, remove],
    );

    // The range that opened the dialog goes with it.
    const closeDraft = () => {
        setDraft(null);
        apiRef.current?.setCellSelectionModel([]);
    };
    const book = () => {
        if (!draft) return;
        const clash = clashOf(draft.room, draft.start, draft.length);
        if (clash) {
            setMessage(\`Overlaps \${clash.title}\`);
            return closeDraft();
        }
        const b: Booking = {
            id: \`new-\${Date.now().toString(36)}\`,
            room: draft.room,
            title: draft.title.trim() || "Meeting",
            owner: YOU,
            start: draft.start,
            length: draft.length,
            date: day,
            weekly: draft.weekly,
        };
        setStore((s) =>
            b.weekly ? { ...s, series: [...s.series, b] } : { ...s, created: [...s.created, b] },
        );
        setSelectedId(b.id);
        closeDraft();
        setMessage(\`Booked: \${roomName(b.room)} \${timeRange(b.start, b.length)}\`);
        apiRef.current?.setCellFocus(b.room, slotField(b.start));
    };

    const bookedSlots = bookings.reduce((n, b) => n + b.length, 0);
    const go = (key: string) => {
        setDay(key);
        setSelectedId(null);
    };

    return (
        <>
            <ControlBar>
                <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: "center" }}>
                    <Button size="small" variant="outlined" onClick={() => go(addDays(day, -1))}>
                        Previous day
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        onClick={() => go(today)}
                        disabled={day === today}
                    >
                        Today
                    </Button>
                    <Button size="small" variant="outlined" onClick={() => go(addDays(day, 1))}>
                        Next day
                    </Button>
                </Stack>
                <ValueRow label="Day" value={DATE_FORMAT.format(parseDay(day))} />
                <ValueRow label="Bookings" value={bookings.length} />
                <ValueRow
                    label="Booked"
                    value={\`\${Math.round((bookedSlots / (ROOMS.length * SLOT_COUNT)) * 100)}%\`}
                />
            </ControlBar>
            <Paper variant="outlined" className="rb-details" aria-label="Selected booking">
                {selected ? (
                    <Stack
                        direction="row"
                        useFlexGap
                        sx={{ gap: 2, alignItems: "center", flexWrap: "wrap" }}
                    >
                        <Typography variant="subtitle2">{selected.title}</Typography>
                        <ValueRow label="Room" value={roomName(selected.room)} />
                        <ValueRow label="Time" value={timeRange(selected.start, selected.length)} />
                        <ValueRow label="Repeats" value={selected.weekly ? "Weekly" : "Once"} />
                        <ValueRow label="Owner" value={selected.owner} />
                        <Button size="small" color="error" onClick={() => remove(selected)}>
                            Delete
                        </Button>
                    </Stack>
                ) : (
                    <Typography variant="body2" color="text.secondary">
                        No booking selected
                    </Typography>
                )}
            </Paper>
            <Grid
                apiRef={apiRef}
                data={rows}
                columns={COLUMNS}
                getRowId={(r) => r.id}
                getCellMerge={getCellMerge}
                getCellClassName={getCellClassName}
                onCellMouseDown={onCellMouseDown}
                onCellKeyDown={onCellKeyDown}
                cellSelection={CELL_SELECTION}
                isCellRangeSelectable={isCellRangeSelectable}
                onCellRangeSelectionChange={onCellRangeSelectionChange}
                isRowSelectable={NO_SELECT}
                initialColumnPinning={PINNING}
                features={FEATURES}
                height={640}
                aria-label="Room bookings"
            />
            <Dialog open={!!draft} onClose={closeDraft} aria-labelledby="rb-new-title">
                <DialogTitle id="rb-new-title">New booking</DialogTitle>
                {draft && (
                    <DialogContent>
                        <Stack useFlexGap sx={{ gap: 2, pt: 1, minWidth: 320 }}>
                            <ValueRow label="Room" value={roomName(draft.room)} />
                            <ValueRow label="Time" value={timeRange(draft.start, draft.length)} />
                            <TextField
                                // oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog opens to name the booking
                                autoFocus
                                label="Title"
                                size="small"
                                value={draft.title}
                                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") book();
                                }}
                            />
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={draft.weekly}
                                        onChange={(e) =>
                                            setDraft({ ...draft, weekly: e.target.checked })
                                        }
                                    />
                                }
                                label="Weekly"
                            />
                        </Stack>
                    </DialogContent>
                )}
                <DialogActions>
                    <Button onClick={closeDraft}>Cancel</Button>
                    <Button variant="contained" onClick={book}>
                        Book
                    </Button>
                </DialogActions>
            </Dialog>
            <Snackbar
                open={!!message}
                message={message}
                autoHideDuration={3000}
                onClose={(_, reason) => reason !== "clickaway" && setMessage(null)}
            />
        </>
    );
}
`;export{e as default};