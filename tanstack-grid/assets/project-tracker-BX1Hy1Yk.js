var e=`import CloseIcon from "@mui/icons-material/Close";
import { Box, Button, Divider, IconButton, Paper, Stack, Typography } from "@mui/material";
import { useCallback, useMemo, useRef, useState, type JSX } from "react";

import Grid, {
    readPersistedState,
    useGridApiRef,
    type GridRow,
    type GridState,
    type OnCellEditCommit,
    type PersistenceConfig,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";
import { AssigneeAvatar, DUE_FORMAT, StatusChip, taskColumns } from "./columns";
import { isOverdue, makeTasks, ME, today, type Task } from "./tasks";
import { TrackerActionsContext, TrackerToolbarSlot } from "./toolbar";
import { builtInViews, readSavedViews, writeSavedViews, type SavedView } from "./views";
import "./tracker.css";

const PERSISTENCE: PersistenceConfig = { key: "tg-demo-project-tracker" };
const VIEW_KEY = "tg-demo-project-tracker-view";
const FEATURES = { quickFilter: true } as const;
const SLOTS = { toolbar: TrackerToolbarSlot };
const PAGE_SIZES = [50, 200, 1000];
const SIZES = [
    { value: 5_000, label: "5,000" },
    { value: 50_000, label: "50,000" },
] as const;
const GROUP_BY = [
    { value: "", label: "None" },
    { value: "status", label: "Status" },
    { value: "assignee", label: "Assignee" },
    { value: "status,assignee", label: "Status, assignee" },
] as const;

const taskId = (t: Task) => String(t.id);
const dueText = new Intl.DateTimeFormat("en-US", DUE_FORMAT);
const DEFAULT_VIEW = "By status";

const readView = (): string => {
    try {
        return localStorage.getItem(VIEW_KEY) ?? DEFAULT_VIEW;
    } catch {
        return DEFAULT_VIEW;
    }
};
const writeView = (name: string) => {
    try {
        localStorage.setItem(VIEW_KEY, name);
    } catch {
        // The view name is a convenience; the layout itself is persisted by the grid.
    }
};

function TaskDetails({
    task,
    now,
    onClose,
    onMarkDone,
}: {
    task: Task;
    now: Date;
    onClose: () => void;
    onMarkDone: () => void;
}): JSX.Element {
    const field = (label: string, value: JSX.Element | string) => (
        <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: "center" }}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 90, flexShrink: 0 }}>
                {label}
            </Typography>
            {typeof value === "string" ? <Typography variant="body2">{value}</Typography> : value}
        </Stack>
    );
    return (
        <Paper
            variant="outlined"
            component="aside"
            aria-label="Task details"
            sx={{
                width: 300,
                flexShrink: 0,
                p: 2,
                display: "grid",
                gap: 1.5,
                alignContent: "start",
            }}
        >
            <Stack direction="row" useFlexGap sx={{ alignItems: "start", gap: 1 }}>
                <Typography variant="subtitle1" component="h2" sx={{ flexGrow: 1 }}>
                    {task.title}
                </Typography>
                <IconButton size="small" aria-label="Close details" onClick={onClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Stack>
            <Typography variant="body2" color="text.secondary">
                Task {task.id} in {task.project}
            </Typography>
            <Divider />
            {field("Status", <StatusChip status={task.status} />)}
            {field(
                "Assignee",
                <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: "center" }}>
                    <AssigneeAvatar name={task.assignee} size={28} />
                    <Typography variant="body2">{task.assignee}</Typography>
                </Stack>,
            )}
            {field("Priority", task.priority)}
            {field("Progress", \`\${task.progress}%\`)}
            {field(
                "Due date",
                isOverdue(task, now) ? (
                    <Typography variant="body2" color="error">
                        {dueText.format(task.due)}, overdue
                    </Typography>
                ) : (
                    dueText.format(task.due)
                ),
            )}
            {field("Estimate", \`\${task.estimate} h\`)}
            <Divider />
            <Typography variant="body2">{task.notes}</Typography>
            <Button
                variant="outlined"
                size="small"
                disabled={task.status === "Done"}
                onClick={onMarkDone}
            >
                Mark done
            </Button>
        </Paper>
    );
}

export default function ProjectTrackerDemo(): JSX.Element {
    const now = useMemo(() => today(), []);
    const columns = useMemo(() => taskColumns(now), [now]);
    const [size, setSize] = useState<number>(5_000);
    const [tasks, setTasks] = useState(() => makeTasks(size));
    const [grouping, setGrouping] = useState<string[]>(
        () => readPersistedState(PERSISTENCE).grouping ?? ["status"],
    );
    const [search, setSearch] = useState("");
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({});
    const [openId, setOpenId] = useState<number | null>(null);
    const [savedViews, setSavedViews] = useState(readSavedViews);
    const [view, setView] = useState(readView);
    const views = useMemo(() => [...builtInViews(), ...savedViews], [savedViews]);
    const apiRef = useGridApiRef<Task>();

    // A view's own restoreState calls the change callbacks below; only the user's changes clear it.
    const applyingView = useRef(false);
    const pickView = (name: string) => {
        const picked = views.find((v) => v.name === name);
        if (!picked || !apiRef.current) return;
        applyingView.current = true;
        apiRef.current.restoreState(picked.state);
        applyingView.current = false;
        setView(name);
        writeView(name);
    };
    const viewChanged = useCallback(() => {
        if (applyingView.current) return;
        setView("");
        writeView("");
    }, []);
    const changeGrouping = useCallback(
        (next: string[]) => {
            setGrouping(next);
            viewChanged();
        },
        [viewChanged],
    );

    const selectedIds = useMemo(() => {
        const ids = new Set(tasks.map(taskId));
        return Object.keys(rowSelection).filter((id) => rowSelection[id] && ids.has(id));
    }, [tasks, rowSelection]);

    const saveEdit = useCallback<OnCellEditCommit<Task>>(({ rowId, columnId, value }) => {
        setTasks((all) =>
            all.map((t) => {
                if (taskId(t) !== rowId) return t;
                const next = { ...t, [columnId]: value };
                if (columnId === "status" && value === "Done") next.progress = 100;
                return next;
            }),
        );
    }, []);

    const markDone = (ids: ReadonlySet<string>) =>
        setTasks((all) =>
            all.map((t) =>
                ids.has(taskId(t)) && t.status !== "Done"
                    ? { ...t, status: "Done", progress: 100 }
                    : t,
            ),
        );

    const newTask = () => {
        const id = tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;
        const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
        const task: Task = {
            id,
            title: "New task",
            project: "Website",
            status: "To do",
            assignee: ME,
            priority: "Medium",
            progress: 0,
            due,
            estimate: 4,
            notes: "Add notes in your own tracker.",
        };
        setTasks((all) => [task, ...all]);
        setOpenId(id);
    };

    const saveView = (name: string) => {
        const state = apiRef.current?.exportState();
        if (!state) return;
        const next: SavedView[] = [
            ...savedViews,
            { name, state: { ...state, grouping, globalFilter: search } },
        ];
        setSavedViews(next);
        writeSavedViews(next);
        setView(name);
        writeView(name);
    };

    const openRow = useCallback((row: GridRow<Task>) => {
        if (!row.getIsGrouped()) setOpenId(row.original.id);
    }, []);

    const resize = (next: number) => {
        setSize(next);
        setTasks(makeTasks(next));
        setRowSelection({});
        setOpenId(null);
    };

    const open = openId === null ? undefined : tasks.find((t) => t.id === openId);

    return (
        <>
            <ControlBar>
                <Choices label="Tasks" value={size} options={SIZES} onChange={resize} />
                <Choices
                    label="Group by"
                    value={grouping.join(",")}
                    options={GROUP_BY}
                    onChange={(g) => changeGrouping(g ? g.split(",") : [])}
                />
            </ControlBar>
            <Box sx={{ display: "flex", gap: 2, alignItems: "stretch" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <TrackerActionsContext
                        value={{
                            selected: selectedIds.length,
                            views,
                            view,
                            onPickView: pickView,
                            onSaveView: saveView,
                            onNewTask: newTask,
                            onMarkDone: () => markDone(new Set(selectedIds)),
                            onExport: () => void apiRef.current?.exportRows("csv"),
                        }}
                    >
                        <Grid
                            apiRef={apiRef}
                            data={tasks}
                            columns={columns}
                            getRowId={taskId}
                            features={FEATURES}
                            persistence={PERSISTENCE}
                            initialSorting={[{ id: "due", desc: false }]}
                            grouping={grouping}
                            onGroupingChange={changeGrouping}
                            globalFilter={search}
                            onGlobalFilterChange={setSearch}
                            onColumnFiltersChange={viewChanged}
                            onSortingChange={viewChanged}
                            rowSelection={rowSelection}
                            onRowSelectionChange={setRowSelection}
                            onRowClick={({ rowNode }) => openRow(rowNode)}
                            onCellEditCommit={saveEdit}
                            initialPageSize={50}
                            rowsPerPageOptions={PAGE_SIZES}
                            height={560}
                            slots={SLOTS}
                        />
                    </TrackerActionsContext>
                </Box>
                {open && (
                    <TaskDetails
                        task={open}
                        now={now}
                        onClose={() => setOpenId(null)}
                        onMarkDone={() => markDone(new Set([taskId(open)]))}
                    />
                )}
            </Box>
        </>
    );
}
`;export{e as default};