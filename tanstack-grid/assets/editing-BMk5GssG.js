var e=`import {
    Button,
    FormControlLabel,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import Grid, {
    booleanColumn,
    dateColumn,
    numberColumn,
    rowEditActionsColumn,
    textColumn,
    type GridApi,
    type GridCellNotesModel,
    type GridClipboardPasteOptions,
    type GridColumnDef,
    type GridRowsAddParams,
    type OnCellEditCommit,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import {
    DEPARTMENTS,
    STATUSES,
    employeeId,
    makeEmployees,
    type Employee,
} from "../../data/d2-employees";

const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
});
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

interface EditRow extends Employee {
    fullTime: boolean;
}

const makeRows = (): EditRow[] =>
    makeEmployees(200).map((e) => ({ ...e, fullTime: e.id % 4 !== 0 }));

type EditModeChoice = "cell" | "row" | "dialog";
const EDIT_MODES = [
    { value: "cell", label: "Cell" },
    { value: "row", label: "Row" },
    { value: "dialog", label: "Dialog" },
] as const;

let nextId = 10_000;
const newRow = (): EditRow => ({
    id: nextId++,
    name: "",
    email: "",
    department: DEPARTMENTS[0],
    role: "",
    country: "",
    salary: 0,
    bonus: 0,
    rating: 3,
    startDate: new Date(),
    status: STATUSES[0],
    fullTime: true,
});
// A paste past the last row adds rows with these defaults.
const PASTE_OPTIONS: GridClipboardPasteOptions<EditRow> = {
    createRows: ({ count }) => Array.from({ length: count }, newRow),
};
const NOTES: GridCellNotesModel = {
    "2": {
        salary: {
            comments: [
                { id: "n1", text: "Raise from March", author: "Eva", time: Date.UTC(2026, 1, 3) },
                { id: "n2", text: "Approved", author: "Tom", time: Date.UTC(2026, 1, 5) },
            ],
        },
    },
    "5": {
        status: {
            comments: [
                { id: "n3", text: "Back next week", author: "Eva", time: Date.UTC(2026, 2, 9) },
            ],
            resolved: true,
        },
    },
};
const NOTE_OPTIONS = { author: "You" };

type SaveMode = "instant" | "slow" | "fail";
const SAVE_MODES = [
    { value: "instant", label: "Instant" },
    { value: "slow", label: "1,500 ms" },
    { value: "fail", label: "Fails" },
] as const;
const SAVE_MS = 1500;

const buildColumns = (editable: boolean): GridColumnDef<EditRow>[] => [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", {
        size: 170,
        meta: { editable, validate: (v) => (String(v ?? "").trim() ? null : "Need a name") },
    }),
    textColumn("department", {
        size: 150,
        meta: { editable, editor: "select", editorOptions: DEPARTMENTS },
    }),
    booleanColumn<EditRow>("fullTime", {
        header: "Full time",
        size: 100,
        meta: { editable },
    }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
        meta: {
            editable,
            validate: (v) => (typeof v === "number" && v >= 0 ? null : "Need 0 or more"),
        },
    }),
    numberColumn("rating", {
        size: 100,
        locale: "en-US",
        format: { minimumFractionDigits: 1 },
        meta: {
            editable,
            validate: (v) => (typeof v === "number" && v >= 1 && v <= 5 ? null : "Need 1 to 5"),
        },
    }),
    dateColumn("startDate", {
        header: "Start date",
        size: 150,
        locale: "en-US",
        meta: { editable },
    }),
    textColumn("status", { size: 120, meta: { editable, editorOptions: STATUSES } }),
];

const show = (value: unknown, columnId: string): string => {
    if (value instanceof Date) return dates.format(value);
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "number")
        return columnId === "salary" ? money.format(value) : String(value);
    return value == null ? "" : String(value);
};

interface LogEntry {
    key: number;
    rowId: string;
    column: string;
    before: string;
    after: string;
}

const LOG_SIZE = 6;

export default function EditingDemo() {
    const [rows, setRows] = useState(makeRows);
    const [editable, setEditable] = useState(true);
    const [saveMode, setSaveMode] = useState<SaveMode>("instant");
    const [optimistic, setOptimistic] = useState(true);
    const [editMode, setEditMode] = useState<EditModeChoice>("cell");
    const apiRef = useRef<GridApi<EditRow>>(null);
    const timers = useRef(new Set<number>());
    // The latest edit per cell; an older delayed refresh must not overwrite it.
    const latest = useRef(new Map<string, number>());
    const editSeq = useRef(0);
    useEffect(() => {
        const pending = timers.current;
        return () => pending.forEach((id) => window.clearTimeout(id));
    }, []);
    const [log, setLog] = useState<LogEntry[]>([]);
    const [edits, setEdits] = useState(0);
    const columns = useMemo(
        () =>
            editMode !== "cell"
                ? [...buildColumns(editable), rowEditActionsColumn<EditRow>()]
                : buildColumns(editable),
        [editable, editMode],
    );

    const later = useCallback((ms: number, run: () => void) => {
        const id = window.setTimeout(() => {
            timers.current.delete(id);
            run();
        }, ms);
        timers.current.add(id);
    }, []);

    const commit = useCallback<OnCellEditCommit<EditRow>>(
        ({ rowId, columnId, value, previous }) => {
            const cellKey = \`\${rowId}:\${columnId}\`;
            const seq = ++editSeq.current;
            latest.current.set(cellKey, seq);
            const apply = () => {
                if (latest.current.get(cellKey) !== seq) return;
                setRows((all) =>
                    all.map((r) => (employeeId(r) === rowId ? { ...r, [columnId]: value } : r)),
                );
                setEdits((n) => n + 1);
                setLog((entries) =>
                    [
                        {
                            key: Date.now() + Math.random(),
                            rowId,
                            column: columnId,
                            before: show(previous, columnId),
                            after: show(value, columnId),
                        },
                        ...entries,
                    ].slice(0, LOG_SIZE),
                );
            };
            if (saveMode === "instant") return apply();
            return new Promise<void>((resolve, reject) =>
                later(SAVE_MS, () => {
                    if (saveMode === "fail") return reject(new Error("Server error"));
                    resolve();
                    // The saved value shows marked until the next refresh brings it back.
                    later(SAVE_MS, apply);
                }),
            );
        },
        [saveMode, later],
    );

    const addRows = useCallback(
        ({ rows: added }: GridRowsAddParams<EditRow>) => setRows((all) => [...all, ...added]),
        [],
    );

    return (
        <>
            <ControlBar>
                <FormControlLabel
                    label="Editing"
                    control={<Switch checked={editable} onChange={(_, on) => setEditable(on)} />}
                />
                <Choices
                    label="Mode"
                    value={editMode}
                    options={EDIT_MODES}
                    onChange={setEditMode}
                />
                <Choices
                    label="Save"
                    value={saveMode}
                    options={SAVE_MODES}
                    onChange={setSaveMode}
                />
                <FormControlLabel
                    label="Optimistic"
                    control={
                        <Switch checked={optimistic} onChange={(_, on) => setOptimistic(on)} />
                    }
                />
                <Button size="small" onClick={() => apiRef.current?.openRowDialog()}>
                    Add row
                </Button>
                <Button size="small" onClick={() => apiRef.current?.undo()}>
                    Undo
                </Button>
                <Button size="small" onClick={() => apiRef.current?.redo()}>
                    Redo
                </Button>
                <ValueRow label="Edits" value={edits} />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={employeeId}
                apiRef={apiRef}
                onCellEditCommit={commit}
                editMode={editMode}
                editing={{ optimistic, editToggle: true }}
                getNewRow={newRow}
                clipboardPasteOptions={PASTE_OPTIONS}
                onRowsAdd={addRows}
                initialCellNotes={NOTES}
                cellNoteOptions={NOTE_OPTIONS}
                initialPageSize={10}
                height={440}
            />
            <Typography variant="subtitle2" component="h2" sx={{ mt: 2 }} id="edit-log">
                Edit log
            </Typography>
            <Table size="small" aria-labelledby="edit-log" sx={{ maxWidth: 720 }}>
                <TableHead>
                    <TableRow>
                        <TableCell>Row</TableCell>
                        <TableCell>Column</TableCell>
                        <TableCell>Before</TableCell>
                        <TableCell>After</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {log.map((e) => (
                        <TableRow key={e.key}>
                            <TableCell>{e.rowId}</TableCell>
                            <TableCell>{e.column}</TableCell>
                            <TableCell>{e.before}</TableCell>
                            <TableCell>{e.after}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </>
    );
}
`;export{e as default};