var e=`import {
    Box,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from "@mui/material";
import { useState, type KeyboardEvent } from "react";

import Grid, {
    createGridColumnHelper,
    dateColumn,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type GridKeyboardProps,
    type GridShortcuts,
    type GridState,
    type GridTabNavigation,
} from "../../../index";
import { type Choice, Choices, ControlBar, ValueRow } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const rows = makeEmployees(5_000);
const helper = createGridColumnHelper<Employee>();

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 80, locale: "en-US" }),
    helper.group({
        id: "person",
        header: "Person",
        columns: [
            // Screen readers read the name as each row's label.
            textColumn("name", { size: 170, meta: { rowHeader: true } }),
            textColumn("email", { size: 240 }),
        ],
    }),
    helper.group({
        id: "job",
        header: "Job",
        columns: [
            textColumn("department", { size: 150 }),
            textColumn("role", { size: 170 }),
            textColumn("country", { size: 120 }),
        ],
    }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
        // Enter stays off this column; F2 or a digit still edits it.
        meta: { editable: true, suppressKeyboardEvent: ({ event }) => event.key === "Enter" },
    }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

const INITIAL_PINNING: GridState["columnPinning"] = { start: ["id"], end: [] };

const TAB_MODES: readonly Choice<GridTabNavigation>[] = [
    { value: "none", label: "Out" },
    { value: "content", label: "Cells" },
    { value: "header", label: "Headers" },
    { value: "all", label: "All" },
];

// Right at a row end goes on to the next row, Left at its start back to the previous one.
const wrapRows: GridKeyboardProps<Employee>["navigateToNextCell"] = ({
    key,
    previousCell,
    nextCell,
}) => {
    if (nextCell || previousCell.rowIndex < 0) return nextCell;
    if (key === "ArrowRight") return { rowIndex: previousCell.rowIndex + 1, field: "id" };
    if (key === "ArrowLeft" && previousCell.rowIndex > 0)
        return { rowIndex: previousCell.rowIndex - 1, field: "startDate" };
    return null;
};

const rowLabel = (e: Employee) => \`\${e.name}, \${e.role}\`;

const KEYS: readonly [string, string][] = [
    ["Tab, Shift+Tab", "Into or out of the grid"],
    ["Arrow keys", "Next cell"],
    ["Home, End", "First or last cell of the row"],
    ["Ctrl+Home, Ctrl+End", "First or last row"],
    ["Page Up, Page Down", "One screen up or down"],
    ["Space, Shift+Arrow", "Row selection"],
    ["Ctrl+A", "Every row"],
    ["Enter, F2", "Cell editor"],
    ["Shift+F10", "Cell menu"],
    ["Ctrl+C", "Cell or selected rows"],
    ["Ctrl+F", "Find bar"],
    ["Up from row 1", "Column headers"],
    ["Enter on a header", "Sort"],
    ["Ctrl+Enter on a header", "Column menu"],
    ["Alt+Down on a header", "Filter"],
    ["Space on a header", "Column move"],
    ["Right at a row end", "Next row"],
    ["I on a cell", "Person read aloud"],
    ["Enter on Salary", "Nothing: F2 edits"],
];

const keyName = (e: KeyboardEvent) =>
    [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Cmd"]
        .filter(Boolean)
        .concat(e.key === " " ? "Space" : e.key)
        .filter((k, i, all) => all.indexOf(k) === i)
        .join("+");

export default function KeyboardDemo() {
    const [lastKey, setLastKey] = useState("None");
    const [tabMode, setTabMode] = useState<GridTabNavigation>("none");
    const [said, setSaid] = useState("None");
    const api = useGridApiRef<Employee>();
    const shortcuts: GridShortcuts<Employee> = {
        i: ({ cell }) => {
            if (!cell) return false;
            const text = \`\${cell.row.name}, \${cell.row.role}, \${cell.row.country}\`;
            api.current?.announce(text);
            setSaid(text);
        },
    };
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    const selected = Object.values(selection).filter(Boolean).length;
    return (
        <Stack direction={{ xs: "column", lg: "row" }} useFlexGap sx={{ gap: 3 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <ControlBar>
                    <Choices
                        label="Tab"
                        value={tabMode}
                        options={TAB_MODES}
                        onChange={setTabMode}
                    />
                    <TextField size="small" label="Before the grid" />
                    <ValueRow label="Last key" value={lastKey} />
                    <ValueRow label="Selected" value={selected} />
                    <ValueRow label="Read aloud" value={said} />
                </ControlBar>
                <Typography id="staff-title" variant="h6" component="h2" sx={{ mb: 1 }}>
                    Staff directory
                </Typography>
                {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- only reads keys for the Last key readout */}
                <div onKeyDownCapture={(e) => setLastKey(keyName(e))}>
                    <Grid
                        data={rows}
                        columns={columns}
                        getRowId={employeeId}
                        aria-labelledby="staff-title"
                        initialColumnPinning={INITIAL_PINNING}
                        rowSelection={selection}
                        onRowSelectionChange={setSelection}
                        onCellEditCommit={() => undefined}
                        apiRef={api}
                        tabNavigation={tabMode}
                        navigateToNextCell={wrapRows}
                        shortcuts={shortcuts}
                        getRowAriaLabel={rowLabel}
                        // Stable \`data-testid\`s for this page's tests: \`tg-cell-<row>-<column>\`.
                        testIds
                        features={{ toolbar: false, pagination: false }}
                        height={480}
                    />
                </div>
                <TextField size="small" label="After the grid" sx={{ mt: 2 }} />
            </Box>
            <Box component="section" aria-labelledby="key-map-title" sx={{ width: { lg: 360 } }}>
                <Typography id="key-map-title" variant="h6" component="h2" sx={{ mb: 1 }}>
                    Key map
                </Typography>
                <Table size="small" aria-labelledby="key-map-title">
                    <TableHead>
                        <TableRow>
                            <TableCell>Keys</TableCell>
                            <TableCell>Result</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {KEYS.map(([keys, result]) => (
                            <TableRow key={keys}>
                                <TableCell sx={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>
                                    {keys}
                                </TableCell>
                                <TableCell>{result}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Box>
        </Stack>
    );
}
`;export{e as default};