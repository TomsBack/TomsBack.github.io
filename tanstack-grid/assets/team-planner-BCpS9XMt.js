var e=`import { Box, Button, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import { useMemo, useRef, useState, type JSX } from "react";

import {
    dateColumn,
    Grid,
    numberColumn,
    singleSelectColumn,
    textColumn,
    type GridApi,
    type GridCellNotesModel,
    type GridColumnDef,
    type GridRowOrderChangeParams,
    type GridRowsTransferParams,
    type GridRowTransferOptions,
    type OnCellEditCommit,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import {
    BACKLOG,
    countComments,
    makeBacklog,
    makeSprint,
    PEOPLE,
    POINTS,
    PRIORITIES,
    SPRINT_NOTES,
    STATUSES,
    type Task,
} from "./tasks";

const SPRINT_FIRST = new Date(2027, 0, 4).getTime();
const SPRINT_LAST = new Date(2027, 0, 17).getTime();
const dueFormat = { month: "short", day: "numeric" } as const;

const needTitle = (v: unknown) => (String(v ?? "").trim() ? null : "Need a title");
const needPoints = (v: unknown) =>
    POINTS.includes(v as (typeof POINTS)[number]) ? null : "Need 1, 2, 3, 5, 8 or 13";
const needSprintDay = (v: unknown) => {
    const t = v instanceof Date ? v.getTime() : NaN;
    return t >= SPRINT_FIRST && t <= SPRINT_LAST ? null : "Need a date in the sprint";
};

const sprintColumns: GridColumnDef<Task>[] = [
    textColumn<Task>("id", { header: "Key", size: 100 }),
    textColumn<Task>("title", { size: 220, meta: { editable: true, validate: needTitle } }),
    // Editable, so a drop on another status's group row moves the task there.
    singleSelectColumn<Task>("status", {
        size: 130,
        valueOptions: [...STATUSES],
        meta: { editable: true },
    }),
    singleSelectColumn<Task>("assignee", {
        size: 150,
        valueOptions: PEOPLE,
        meta: { editable: true },
    }),
    singleSelectColumn<Task>("priority", {
        size: 110,
        valueOptions: [...PRIORITIES],
        meta: { editable: true },
    }),
    numberColumn<Task>("points", {
        size: 90,
        aggregationFn: "sum",
        meta: { editable: true, validate: needPoints },
    }),
    dateColumn<Task>("due", {
        size: 110,
        locale: "en-US",
        format: dueFormat,
        meta: { editable: true, validate: needSprintDay },
    }),
];
const backlogColumns = sprintColumns.filter((c) => c.id !== "status");

const taskId = (t: Task) => t.id;
const BY_STATUS = ["status"];
const SPRINT_FEATURES = { pagination: false, selectionColumn: false } as const;
const BACKLOG_FEATURES = { ...SPRINT_FEATURES, toolbar: false } as const;
const NOTE_OPTIONS = { author: "You" };

/** Rows that crossed into a list, placed where they were dropped. */
const insertAt = (rows: Task[], p: GridRowsTransferParams<Task>, status: string) => {
    const moved = new Set(p.rowIds);
    const out = rows.filter((r) => !moved.has(r.id));
    out.splice(Math.min(p.targetIndex, out.length), 0, ...p.rows.map((r) => ({ ...r, status })));
    return out;
};
const without = (rows: Task[], ids: readonly string[]) => {
    const gone = new Set(ids);
    return rows.filter((r) => !gone.has(r.id));
};

/** \`rows\` after a move \`onRowOrderChange\` reports: the moved rows land together at \`targetIndex\`. */
const applyMove = (rows: Task[], { oldIndexes, targetIndex }: GridRowOrderChangeParams) => {
    const moved = new Set(oldIndexes);
    const out = rows.filter((_, i) => !moved.has(i));
    out.splice(targetIndex, 0, ...[...moved].sort((a, b) => a - b).map((i) => rows[i]));
    return out;
};

const points = (tasks: readonly Task[]) => tasks.reduce((sum, t) => sum + t.points, 0);

export default function TeamPlannerDemo(): JSX.Element {
    const [sprint, setSprint] = useState(makeSprint);
    const [backlog, setBacklog] = useState(makeBacklog);
    const [notes, setNotes] = useState<GridCellNotesModel>(SPRINT_NOTES);
    const [grouped, setGrouped] = useState(true);
    const [lastChange, setLastChange] = useState("None");
    const sprintApi = useRef<GridApi<Task>>(null);

    const describe = (ids: readonly string[], where: string) =>
        setLastChange(\`\${ids.length === 1 ? ids[0] : \`\${ids.length} tasks\`} to \${where}\`);

    const commit: OnCellEditCommit<Task> = ({ rowId, columnId, value }) => {
        setSprint((rows) => rows.map((t) => (t.id === rowId ? { ...t, [columnId]: value } : t)));
        if (columnId === "status") describe([rowId], String(value));
    };
    const commitBacklog: OnCellEditCommit<Task> = ({ rowId, columnId, value }) =>
        setBacklog((rows) => rows.map((t) => (t.id === rowId ? { ...t, [columnId]: value } : t)));

    // A task arriving in the sprint takes the status of the task it lands next to.
    const toSprint = (p: GridRowsTransferParams<Task>) => {
        if (p.direction === "out") return setSprint((rows) => without(rows, p.rowIds));
        const near = sprint.find((t) => t.id === p.targetId);
        const status = near?.status ?? STATUSES[0];
        setSprint((rows) => insertAt(rows, p, status));
        describe(p.rowIds, status);
    };
    const toBacklog = (p: GridRowsTransferParams<Task>) => {
        if (p.direction === "out") return setBacklog((rows) => without(rows, p.rowIds));
        setBacklog((rows) => insertAt(rows, p, BACKLOG));
        describe(p.rowIds, BACKLOG);
    };
    const transfer = useMemo<GridRowTransferOptions<Task>>(() => ({ group: "planner" }), []);

    const done = useMemo(() => points(sprint.filter((t) => t.status === "Done")), [sprint]);
    const exportSprint = () =>
        void sprintApi.current?.exportRows("xlsx", { fileName: "sprint-board" });

    return (
        <Box>
            <ControlBar>
                <FormControlLabel
                    control={<Switch checked={grouped} onChange={(_, on) => setGrouped(on)} />}
                    label="By status"
                />
                <Button size="small" variant="outlined" onClick={exportSprint}>
                    Export to Excel
                </Button>
                <ValueRow label="Sprint points" value={\`\${done} / \${points(sprint)} done\`} />
                <ValueRow label="Comments" value={countComments(notes)} />
                <ValueRow label="Last change" value={lastChange} />
            </ControlBar>
            <Stack useFlexGap sx={{ gap: 2 }}>
                <Box component="section" aria-label="Sprint">
                    <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                        Sprint 12
                    </Typography>
                    <Grid
                        aria-label="Sprint 12"
                        apiRef={sprintApi}
                        data={sprint}
                        columns={sprintColumns}
                        getRowId={taskId}
                        grouping={grouped ? BY_STATUS : undefined}
                        initialExpanded={true}
                        groupRowsSticky
                        animateRows
                        rowReordering
                        rowTransfer={transfer}
                        onRowsTransfer={toSprint}
                        onRowOrderChange={(move) => setSprint((rows) => applyMove(rows, move))}
                        editMode="dialog"
                        onCellEditCommit={commit}
                        cellNotes={notes}
                        onCellNotesChange={setNotes}
                        cellNoteOptions={NOTE_OPTIONS}
                        features={SPRINT_FEATURES}
                        height={520}
                    />
                </Box>
                <Box component="section" aria-label="Backlog">
                    <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                        Backlog
                    </Typography>
                    <Grid
                        aria-label="Backlog"
                        data={backlog}
                        columns={backlogColumns}
                        getRowId={taskId}
                        rowReordering
                        animateRows
                        rowTransfer={transfer}
                        onRowsTransfer={toBacklog}
                        onRowOrderChange={(move) => setBacklog((rows) => applyMove(rows, move))}
                        editMode="dialog"
                        onCellEditCommit={commitBacklog}
                        features={BACKLOG_FEATURES}
                        height={300}
                    />
                </Box>
            </Stack>
        </Box>
    );
}
`;export{e as default};