var e=`import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import LockIcon from "@mui/icons-material/Lock";
import {
    Alert,
    Box,
    Button,
    Chip,
    IconButton,
    Snackbar,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import { useCallback, useMemo, useRef, useState, type JSX } from "react";
import {
    Grid,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridCellValueChange,
    type GridColumnDef,
    type GridEditingOptions,
    type GridProcessRowUpdate,
    type GridState,
} from "../../../index";
import { integer, rowsParam } from "../../data/d3-random";
import { ControlBar, ValueRow } from "../../shell/controls";
import {
    DAYS,
    makeWeek,
    mondayOf,
    replaceLine,
    type SheetRow,
    WEEK_LIMIT,
    weekTotal,
} from "./sheet";

const hoursFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const dayFormat = new Intl.DateTimeFormat("en-US", { day: "numeric" });
const longFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

const EDITING: GridEditingOptions = { arrowMoves: "typed", tabMoves: "editable" };
const FEATURES = {
    pagination: false,
    sorting: false,
    grouping: false,
    groupingZone: false,
    columnReorder: false,
    selectionColumn: false,
} as const;
const STATUS_BAR = { panels: [{ panel: "aggregation", align: "right" }] } as const;

const isPerson = (row: SheetRow) => row.projects !== undefined;
const show = (h: number | null | undefined) => (h == null ? "" : hoursFormat.format(h));

const checkHours = (v: unknown) => {
    if (v == null) return null;
    if (typeof v !== "number" || v < 0 || v > 24) return "Need 0 to 24";
    return Number.isInteger(v * 4) ? null : "Need quarter hours";
};

/** Why a day cell is read-only, or null when it takes hours. */
const lockReason = (row: SheetRow, day: number, approved: Date | null): string | null => {
    if (approved) return \`Approved \${longFormat.format(approved)}\`;
    if (row.leave?.[day]) return "Leave";
    return null;
};

const DayCell = ({ value, reason }: { value: number | null; reason: string | null }) =>
    reason ? (
        <Box component="span" sx={{ color: "text.disabled" }}>
            {reason === "Leave" ? "Leave" : show(value)}
        </Box>
    ) : (
        show(value)
    );

const makeColumns = (monday: Date, approved: Date | null): GridColumnDef<SheetRow>[] => [
    textColumn<SheetRow>("name", { header: "Person and project", size: 190 }),
    ...DAYS.map((day, d) => {
        const date = new Date(monday);
        date.setDate(date.getDate() + d);
        return numberColumn<SheetRow>((row) => row.hours[d] ?? null, {
            id: \`d\${d}\`,
            header: \`\${day} \${dayFormat.format(date)}\`,
            size: 78,
            cell: (info) => (
                <DayCell
                    value={info.getValue() as number | null}
                    reason={
                        isPerson(info.row.original)
                            ? null
                            : lockReason(info.row.original, d, approved)
                    }
                />
            ),
            meta: {
                editable: (row: SheetRow) => !isPerson(row) && !lockReason(row, d, approved),
                validate: checkHours,
                valueSetter: (value: number | null, row: SheetRow) => ({
                    ...row,
                    hours: row.hours.map((h, i) => (i === d ? value : h)),
                }),
                // Read-only cells say why.
                tooltip: ({ row }: { row: SheetRow }) =>
                    isPerson(row) ? null : lockReason(row, d, approved),
                footer: "sum",
                footerFormat: (v: number) => hoursFormat.format(v),
            },
        });
    }),
    numberColumn<SheetRow>(weekTotal, {
        id: "total",
        header: "Week",
        size: 150,
        cell: (info) => {
            const total = info.getValue() as number;
            const over = isPerson(info.row.original) && total > WEEK_LIMIT;
            return (
                <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: "center", justifyContent: "flex-end" }}
                >
                    {over && <Chip size="small" color="warning" label={\`Over \${WEEK_LIMIT} h\`} />}
                    <span>{show(total)}</span>
                </Stack>
            );
        },
        meta: { footer: "sum", footerFormat: (v: number) => hoursFormat.format(v) },
    }),
];

const DAY_FIELDS = new Set(DAYS.map((_, d) => \`d\${d}\`));

export default function TimesheetDemo(): JSX.Element {
    const people = rowsParam(24);
    const [today] = useState(() => new Date());
    const [week, setWeek] = useState(0);
    const [weeks, setWeeks] = useState(() => new Map<number, SheetRow[]>());
    const rows = useMemo(() => weeks.get(week) ?? makeWeek(people, week), [weeks, week, people]);
    const [expanded, setExpanded] = useState<GridState["expanded"]>(true);
    const [fillValue, setFillValue] = useState("8");
    const [toast, setToast] = useState<string | null>(null);
    const api = useGridApiRef<SheetRow>();
    const fillRef = useRef<HTMLInputElement>(null);

    // Weeks before this one were approved the Tuesday after: read-only.
    const { monday, approved, columns } = useMemo(() => {
        const start = mondayOf(today, week);
        let approvedOn: Date | null = null;
        if (week < 0) {
            approvedOn = mondayOf(today, week + 1);
            approvedOn.setDate(approvedOn.getDate() + 1);
        }
        return { monday: start, approved: approvedOn, columns: makeColumns(start, approvedOn) };
    }, [today, week]);

    const saveLine: GridProcessRowUpdate<SheetRow> = (line) => {
        // One call per row: a fill over many rows chains on the latest week.
        setWeeks((all) => new Map(all).set(week, replaceLine(all.get(week) ?? rows, line)));
        return line;
    };

    const write = useCallback(
        async (changes: GridCellValueChange[], done: (n: number) => string) => {
            const grid = api.current;
            if (!grid || changes.length === 0) return;
            const error = await grid.setCellValues(changes);
            setToast(error ? \`Not filled: \${error}\` : done(changes.length));
        },
        [api],
    );

    const fillSelection = useCallback(() => {
        const value = fillValue.trim() === "" ? null : Number(fillValue);
        const cells = api.current?.getSelectedCellsAsArray() ?? [];
        const changes = cells
            .filter((c) => DAY_FIELDS.has(c.field))
            .map((c) => ({ id: c.id, field: c.field, value }));
        if (changes.length === 0) {
            setToast("Nothing to fill: no day cells selected");
            return;
        }
        void write(changes, (n) => \`Filled: \${integer.format(n)} cells\`);
    }, [api, fillValue, write]);

    const copyLastWeek = useCallback(() => {
        const last = weeks.get(week - 1) ?? makeWeek(people, week - 1);
        const before = new Map(last.flatMap((p) => p.projects ?? []).map((l) => [l.id, l]));
        const changes: GridCellValueChange[] = [];
        for (const line of rows.flatMap((p) => p.projects ?? [])) {
            const old = before.get(line.id);
            if (!old) continue;
            DAYS.forEach((_, d) => {
                if (old.hours[d] !== line.hours[d] && !lockReason(line, d, approved))
                    changes.push({ id: line.id, field: \`d\${d}\`, value: old.hours[d] });
            });
        }
        if (changes.length === 0) {
            setToast("Nothing to copy: same hours as last week");
            return;
        }
        void write(changes, (n) => \`Copied from last week: \${integer.format(n)} cells\`);
    }, [weeks, week, people, rows, approved, write]);

    // The app's own keys while focus is in the grid: Ctrl+Shift+F fills, Ctrl+Shift+L copies last week.
    const shortcuts = useMemo(() => {
        const locked = () => {
            setToast("Week approved: read-only");
            return true;
        };
        return {
            "mod+shift+f": () => (approved ? locked() : fillSelection()),
            "mod+shift+l": () => (approved ? locked() : copyLastWeek()),
        };
    }, [approved, fillSelection, copyLastWeek]);

    const total = rows.reduce((sum, p) => sum + weekTotal(p), 0);
    const over = rows.filter((p) => weekTotal(p) > WEEK_LIMIT).length;

    return (
        <Box>
            <ControlBar>
                <Stack direction="row" sx={{ alignItems: "center" }}>
                    <IconButton aria-label="Previous week" onClick={() => setWeek((w) => w - 1)}>
                        <ChevronLeftIcon />
                    </IconButton>
                    <Typography variant="subtitle1" sx={{ minWidth: 170, textAlign: "center" }}>
                        Week of {longFormat.format(monday)}
                    </Typography>
                    <IconButton aria-label="Next week" onClick={() => setWeek((w) => w + 1)}>
                        <ChevronRightIcon />
                    </IconButton>
                    {approved ? (
                        <Chip icon={<LockIcon />} size="small" label="Approved" />
                    ) : (
                        <Chip size="small" color="primary" variant="outlined" label="Open" />
                    )}
                </Stack>
                <TextField
                    inputRef={fillRef}
                    size="small"
                    label="Fill value"
                    value={fillValue}
                    onChange={(e) => setFillValue(e.target.value)}
                    disabled={!!approved}
                    sx={{ width: 110 }}
                    slotProps={{ htmlInput: { inputMode: "decimal" } }}
                />
                <Button disabled={!!approved} onClick={fillSelection}>
                    Fill selection
                </Button>
                <Button disabled={!!approved} onClick={copyLastWeek}>
                    Copy last week
                </Button>
                <ValueRow label="Week total" value={\`\${hoursFormat.format(total)} h\`} />
                <ValueRow label={\`Over \${WEEK_LIMIT} h\`} value={integer.format(over)} />
            </ControlBar>
            <Grid<SheetRow>
                apiRef={api}
                data={rows}
                columns={columns}
                getRowId={(r) => r.id}
                getSubRows={(r) => (r.projects ? [...r.projects] : undefined)}
                expanded={expanded}
                onExpandedChange={setExpanded}
                features={FEATURES}
                editing={EDITING}
                cellSelection
                statusBar={STATUS_BAR}
                processRowUpdate={saveLine}
                shortcuts={shortcuts}
                height={520}
            />
            <Snackbar
                open={toast !== null}
                autoHideDuration={4000}
                onClose={() => setToast(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity="info" variant="filled">
                    {toast}
                </Alert>
            </Snackbar>
        </Box>
    );
}
`;export{e as default};