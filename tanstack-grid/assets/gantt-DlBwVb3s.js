var e=`import { Button, Snackbar } from "@mui/material";
import {
    startTransition,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type JSX,
} from "react";

import Grid, {
    createGridColumnHelper,
    dateColumn,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridBodyLayout,
    type GridCellParams,
    type GridCellSpanParams,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import {
    bucketIndex,
    bucketsFor,
    dateOf,
    dayOf,
    SPAN_DAYS,
    timelineOrigin,
    indexTasks,
    makeSchedule,
    PX_PER_DAY,
    taskEnd,
    updateTask,
    type Bucket,
    type Task,
    type Zoom,
} from "./schedule";
import "./gantt.css";

const ZOOMS = [
    { value: "day", label: "Day" },
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
] as const;
const PINNED = ["name", "start", "days"];
const PINNING = { start: PINNED, end: [] };
const FEATURES = {
    pagination: false,
    groupingZone: false,
    columnReorder: false,
    selectionColumn: false,
    sorting: false,
    columnFilters: false,
    toolbar: false,
    // On at every zoom: Month's 15 columns would turn it off, and each zoom would re-measure the body.
    columnVirtualization: true,
};
const ROW_HEIGHT = 36;
const helper = createGridColumnHelper<Task>();
const subTasks = (t: Task) => t.children;
const taskId = (t: Task) => t.id;
const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

const todayParam = () => {
    const day = new URLSearchParams(globalThis.location?.search ?? "").get("today");
    const [y, m, d] = (day ?? "").split("-").map(Number);
    return y && m && d ? new Date(y, m - 1, d) : null;
};

interface Timeline {
    origin: Date;
    zoom: Zoom;
    buckets: Bucket[];
    /** Bucket position by column id. */
    at: Map<string, number>;
    px: number;
    today: number;
}

/** The bar of a task, in the cell of the bucket where it starts; the merge widens that cell. */
function TaskBar({ task, bucket, px }: { task: Task; bucket: Bucket; px: number }) {
    const left = (task.start - bucket.startDay) * px;
    if (task.kind === "milestone")
        return (
            <div
                className="gantt-bar gantt-milestone"
                data-task={task.id}
                style={{ marginInlineStart: left - 7 }}
            >
                <span className="gantt-diamond" />
            </div>
        );
    const width = Math.max(task.days * px, 3);
    const leaf = task.kind === "task";
    return (
        <div
            className={\`gantt-bar gantt-\${task.kind}\`}
            data-task={task.id}
            style={{ marginInlineStart: left, width }}
        >
            <span
                className="gantt-progress"
                style={{ width: \`\${Math.round(task.progress * 100)}%\` }}
            />
            {leaf && width > 70 && <span className="gantt-label">{task.name}</span>}
            {leaf && <span className="gantt-edge gantt-edge-start" data-edge="start" />}
            {leaf && <span className="gantt-edge gantt-edge-end" data-edge="end" />}
        </div>
    );
}

// The same definitions at every zoom, so their cells stay mounted.
const pinnedColumns = (origin: Date): GridColumnDef<Task>[] => [
    textColumn<Task>("name", { header: "Task", size: 230 }),
    dateColumn<Task>((t) => dateOf(origin, t.start), {
        id: "start",
        header: "Start",
        size: 104,
        format: { month: "short", day: "numeric" },
        locale: "en-US",
    }),
    numberColumn<Task>("days", { header: "Days", size: 72 }),
];

const columnsFor = (tl: Timeline, pinned: GridColumnDef<Task>[]): GridColumnDef<Task>[] => {
    const groups = new Map<string, Bucket[]>();
    for (const b of tl.buckets) {
        const list = groups.get(b.group);
        if (list) list.push(b);
        else groups.set(b.group, [b]);
    }
    return [
        ...pinned,
        ...[...groups].map(([group, buckets], g) =>
            helper.group({
                id: \`\${tl.zoom}-g\${g}\`,
                header: group,
                meta: { headerClassName: "gantt-head-group" },
                columns: buckets.map((b) =>
                    helper.display({
                        id: b.id,
                        header: b.label,
                        size: b.days * tl.px,
                        minSize: b.days * tl.px,
                        enableResizing: false,
                        enableHiding: false,
                        enablePinning: false,
                        meta: {
                            headerClassName: "gantt-head",
                            title: SHORT_DATE.format(dateOf(tl.origin, b.startDay)),
                        },
                        cell: ({ row }) =>
                            tl.buckets[bucketIndex(tl.buckets, row.original.start)] === b ? (
                                <TaskBar task={row.original} bucket={b} px={tl.px} />
                            ) : null,
                    }),
                ),
            }),
        ),
    ];
};

interface View {
    tl: Timeline;
    columns: GridColumnDef<Task>[];
}
// Built once per zoom: a zoom back reuses its column definitions.
const views = new WeakMap<Date, { pinned: GridColumnDef<Task>[]; byZoom: Map<Zoom, View> }>();
const viewFor = (origin: Date, today: number, zoom: Zoom): View => {
    let all = views.get(origin);
    if (!all) views.set(origin, (all = { pinned: pinnedColumns(origin), byZoom: new Map() }));
    let view = all.byZoom.get(zoom);
    if (!view) {
        const buckets = bucketsFor(origin, zoom);
        const tl: Timeline = {
            origin,
            zoom,
            buckets,
            at: new Map(buckets.map((b, i) => [b.id, i])),
            px: PX_PER_DAY[zoom],
            today,
        };
        all.byZoom.set(zoom, (view = { tl, columns: columnsFor(tl, all.pinned) }));
    }
    return view;
};

/** Arrows from each dependency's end to its task's start, and today's line. */
function Overlay({
    layout,
    tl,
    tasks,
}: {
    layout: GridBodyLayout;
    tl: Timeline;
    tasks: Map<string, Task>;
}) {
    const dayX = (day: number) => {
        const b = tl.buckets[bucketIndex(tl.buckets, day)];
        const rect = layout.getColumnRect(b.id);
        return rect ? rect.x + (day - b.startDay) * tl.px : null;
    };
    const paths: JSX.Element[] = [];
    for (const task of tasks.values()) {
        const to = layout.getRowRect(task.id);
        if (!to) continue;
        for (const dep of task.deps) {
            const before = tasks.get(dep);
            const from = before && layout.getRowRect(dep);
            if (!before || !from) continue;
            const x1 = dayX(taskEnd(before));
            const x2 = dayX(task.start);
            if (x1 === null || x2 === null) continue;
            const y1 = from.y + from.height / 2;
            const y2 = to.y + to.height / 2;
            const late = task.start < taskEnd(before);
            // Right out of the bar, down between the rows, then into the next bar's start.
            const midY = y2 - (to.height / 2) * Math.sign(y2 - y1);
            const d =
                x2 - x1 >= 12
                    ? \`M\${x1},\${y1} H\${x1 + 6} V\${y2} H\${x2 - 1}\`
                    : \`M\${x1},\${y1} H\${x1 + 6} V\${midY} H\${x2 - 8} V\${y2} H\${x2 - 1}\`;
            paths.push(
                <path
                    key={\`\${dep}-\${task.id}\`}
                    d={d}
                    className={late ? "gantt-link gantt-late" : "gantt-link"}
                    markerEnd={late ? "url(#gantt-arrow-late)" : "url(#gantt-arrow)"}
                />,
            );
        }
    }
    const todayX = dayX(tl.today);
    return (
        <>
            <svg className="gantt-links" width={layout.width} height={layout.height} aria-hidden>
                <defs>
                    <marker
                        id="gantt-arrow"
                        viewBox="0 0 6 6"
                        refX="5"
                        refY="3"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                    >
                        <path d="M0,0 L6,3 L0,6 z" className="gantt-head-mark" />
                    </marker>
                    <marker
                        id="gantt-arrow-late"
                        viewBox="0 0 6 6"
                        refX="5"
                        refY="3"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                    >
                        <path d="M0,0 L6,3 L0,6 z" className="gantt-head-late" />
                    </marker>
                </defs>
                {paths}
            </svg>
            {todayX !== null && (
                <div
                    className="gantt-today"
                    style={{
                        transform: \`translateX(\${todayX + tl.px / 2}px)\`,
                        height: layout.height,
                    }}
                />
            )}
        </>
    );
}

interface Drag {
    id: string;
    edge: "move" | "start" | "end";
    /** Press x in content px: the pointer's x plus the body's scroll. */
    x0: number;
    start: number;
    days: number;
    moved: boolean;
}

export default function GanttDemo(): JSX.Element {
    // \`?today=2027-03-10\` pins the date, so the e2e spec sees the same schedule every run.
    const [now] = useState(() => todayParam() ?? new Date());
    const origin = useMemo(() => timelineOrigin(now), [now]);
    const today = dayOf(origin, now);
    const [zoom, setZoom] = useState<Zoom>("day");
    const [tasks, setTasks] = useState(() => makeSchedule(today));
    const [expanded, setExpanded] = useState<GridState["expanded"]>(true);
    // A project's rows unmount or mount together: in a transition, React renders them between frames.
    const onExpandedChange = useCallback(
        (next: GridState["expanded"]) => startTransition(() => setExpanded(next)),
        [],
    );
    const [message, setMessage] = useState<string | null>(null);
    const apiRef = useGridApiRef<Task>();

    const { tl, columns } = viewFor(origin, today, zoom);
    const byId = useMemo(() => indexTasks(tasks), [tasks]);

    // A bar's cell covers every bucket from its first day to its last.
    const getCellMerge = useCallback(
        ({ row, field }: GridCellSpanParams<Task>) => {
            const at = tl.at.get(field);
            if (
                at === undefined ||
                tl.buckets[bucketIndex(tl.buckets, row.start)] !== tl.buckets[at]
            )
                return null;
            const last = bucketIndex(tl.buckets, Math.max(row.start, taskEnd(row) - 1));
            return last > at ? { colSpan: last - at + 1 } : null;
        },
        [tl],
    );
    const weekend = useMemo(() => {
        const out = new Set<string>();
        if (tl.zoom === "day")
            for (const b of tl.buckets)
                if (dateOf(origin, b.startDay).getDay() % 6 === 0) out.add(b.id);
        return out;
    }, [tl, origin]);
    const todayCol = tl.buckets[bucketIndex(tl.buckets, today)].id;
    const getCellClassName = useCallback(
        ({ field }: GridCellParams<Task>) =>
            !tl.at.has(field)
                ? undefined
                : field === todayCol
                  ? "gantt-tl gantt-today-col"
                  : weekend.has(field)
                    ? "gantt-tl gantt-weekend"
                    : "gantt-tl",
        [tl, weekend, todayCol],
    );

    // Drags of a bar, its start or its end, a day at a time.
    const drag = useRef<Drag | null>(null);
    const frame = useRef(0);
    const pending = useRef<{ start: number; days: number } | null>(null);
    useEffect(() => {
        const apply = () => {
            frame.current = 0;
            const d = drag.current;
            const next = pending.current;
            if (d && next) setTasks((all) => updateTask(all, d.id, next));
        };
        // Near an edge the body scrolls; each scroll looks again under the resting pointer.
        let pointer: { clientX: number; clientY: number } | null = null;
        const onMove = (event: { clientX: number; clientY: number }) => {
            const d = drag.current;
            if (!d) return;
            pointer = { clientX: event.clientX, clientY: event.clientY };
            apiRef.current?.autoScrollAt(event.clientX, event.clientY);
            const x = event.clientX + (apiRef.current?.container?.scrollLeft ?? 0);
            const delta = Math.round((x - d.x0) / tl.px);
            const last = SPAN_DAYS - 1;
            let start = d.start;
            let days = d.days;
            if (d.edge === "move") start = Math.max(0, Math.min(last - d.days, d.start + delta));
            else if (d.edge === "start") {
                start = Math.max(0, Math.min(d.start + d.days - 1, d.start + delta));
                days = d.days + d.start - start;
            } else days = Math.max(1, Math.min(last - d.start, d.days + delta));
            if (delta !== 0) d.moved = true;
            pending.current = { start, days };
            frame.current ||= requestAnimationFrame(apply);
        };
        const finish = (cancel: boolean) => {
            const d = drag.current;
            if (!d) return;
            drag.current = null;
            pointer = null;
            apiRef.current?.stopAutoScroll();
            cancelAnimationFrame(frame.current);
            frame.current = 0;
            const next = cancel ? { start: d.start, days: d.days } : pending.current;
            pending.current = null;
            document.body.classList.remove("gantt-dragging");
            if (!next) return;
            setTasks((all) => updateTask(all, d.id, next));
            if (cancel || !d.moved) return;
            const first = SHORT_DATE.format(dateOf(origin, next.start));
            const lastDay = SHORT_DATE.format(
                dateOf(origin, next.start + Math.max(next.days, 1) - 1),
            );
            setMessage(\`\${d.edge === "move" ? "Moved" : "Resized"}: \${first} to \${lastDay}\`);
        };
        const onUp = () => finish(false);
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") finish(true);
        };
        const onScroll = () => {
            if (pointer) onMove(pointer);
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
    }, [apiRef, tl, origin]);

    const onCellMouseDown = useCallback(
        (params: GridCellParams<Task>, event: MouseEvent) => {
            const target = event.target as Element;
            const task = params.row;
            if (event.button !== 0 || !target.closest(".gantt-bar")) return;
            if (task.kind !== "task" && task.kind !== "milestone") return;
            const edge = (target.closest("[data-edge]")?.getAttribute("data-edge") ??
                "move") as Drag["edge"];
            // The bar is ours: no row selection, no cell focus, no range.
            event.preventDefault();
            drag.current = {
                id: task.id,
                edge,
                x0: event.clientX + (apiRef.current?.container?.scrollLeft ?? 0),
                start: task.start,
                days: task.days,
                moved: false,
            };
            document.body.classList.add("gantt-dragging");
        },
        [apiRef],
    );

    // Alt+arrows move the focused task a day; Alt+Shift+arrows change its length.
    const onCellKeyDown = useCallback((params: GridCellParams<Task>, event: KeyboardEvent) => {
        const task = params.row;
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!event.altKey || !step || (task.kind !== "task" && task.kind !== "milestone")) return;
        event.preventDefault();
        const last = SPAN_DAYS - 1;
        const patch =
            event.shiftKey && task.kind === "task"
                ? { days: Math.max(1, Math.min(last - task.start, task.days + step)) }
                : { start: Math.max(0, Math.min(last - task.days, task.start + step)) };
        setTasks((all) => updateTask(all, task.id, patch));
    }, []);

    // A zoom renders in a transition: until it commits, \`tl\` and the DOM show the old zoom while
    // the table already has the new columns. So these read only the pinned columns and scrollLeft.
    const nextZoom = useRef(zoom);
    const aimed = useRef<number | null>(null);
    const timelineView = () => {
        const api = apiRef.current;
        const pinned = tasks[0] && api?.getCellRect(tasks[0].id, PINNED[PINNED.length - 1]);
        const el = api?.container;
        return api && el && pinned
            ? { api, el, view: el.clientWidth - (pinned.x + pinned.width) }
            : null;
    };
    // Centers \`day\` at \`target\`'s scale. With a zoom on its way, the new columns render straight
    // there; otherwise the scroll happens now.
    const centerDay = (day: number, target: Zoom) => {
        const at = timelineView();
        if (!at) return;
        const px = PX_PER_DAY[target];
        const pending = target !== tl.zoom;
        aimed.current = pending ? day : null;
        at.api.scroll({ left: day * px + px / 2 - at.view / 2 }, { withNextRender: pending });
    };
    const scrollToDay = useCallback(
        (day: number) =>
            apiRef.current?.scrollToIndexes({
                colIndex: PINNED.length + bucketIndex(tl.buckets, day),
                align: "center",
            }),
        [apiRef, tl],
    );
    // Today during a zoom aims at the new columns, or the zoom's own scroll would land after it.
    const goToday = () =>
        nextZoom.current === tl.zoom ? scrollToDay(today) : centerDay(today, nextZoom.current);
    // A zoom keeps the day in the middle of the view.
    const changeZoom = (next: Zoom) => {
        const at = timelineView();
        const shown = (at && (at.el.scrollLeft + at.view / 2) / PX_PER_DAY[tl.zoom]) ?? null;
        const day = nextZoom.current === tl.zoom ? shown : aimed.current;
        nextZoom.current = next;
        if (day !== null) centerDay(Math.min(SPAN_DAYS - 1, Math.max(0, Math.floor(day))), next);
        startTransition(() => setZoom(next));
    };
    // Opens on today.
    const opened = useRef(false);
    useEffect(() => {
        if (opened.current) return;
        opened.current = true;
        scrollToDay(today);
    }, [scrollToDay, today]);

    const renderBodyLayer = useCallback(
        (layout: GridBodyLayout) => <Overlay layout={layout} tl={tl} tasks={byId} />,
        [tl, byId],
    );

    let late = 0;
    let leaves = 0;
    for (const t of byId.values()) {
        if (t.kind === "task" || t.kind === "milestone") leaves++;
        for (const dep of t.deps) if (t.start < taskEnd(byId.get(dep)!)) late++;
    }

    return (
        <>
            <ControlBar>
                <Choices label="Zoom" value={zoom} options={ZOOMS} onChange={changeZoom} />
                <Button size="small" variant="outlined" onClick={goToday}>
                    Today
                </Button>
                <ValueRow label="Tasks" value={leaves} />
                <ValueRow label="Late links" value={late} />
            </ControlBar>
            <Grid
                apiRef={apiRef}
                data={tasks}
                columns={columns}
                getRowId={taskId}
                getSubRows={subTasks}
                expanded={expanded}
                onExpandedChange={onExpandedChange}
                getCellMerge={getCellMerge}
                getCellClassName={getCellClassName}
                onCellMouseDown={onCellMouseDown}
                onCellKeyDown={onCellKeyDown}
                renderBodyLayer={renderBodyLayer}
                initialColumnPinning={PINNING}
                features={FEATURES}
                rowHeight={ROW_HEIGHT}
                overscan={4}
                columnOverscan={2}
                plainCells
                height={620}
                aria-label="Project schedule"
            />
            <Snackbar
                open={!!message}
                message={message}
                autoHideDuration={2500}
                onClose={(_, reason) => reason !== "clickaway" && setMessage(null)}
            />
        </>
    );
}
`;export{e as default};