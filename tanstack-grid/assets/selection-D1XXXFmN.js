var e=`import {
    Button,
    Checkbox,
    Chip,
    FormControlLabel,
    Stack,
    Switch,
    Tooltip,
    ToggleButton,
    ToggleButtonGroup,
} from "@mui/material";
import { useMemo, useState } from "react";

import Grid, {
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridCheckboxColDef,
    type GridRow,
    type GridRowCheckboxProps,
    type GridSelectionHeaderScope,
    type GridSelectionOptions,
    type GridState,
    type RowSelectionClickMode,
} from "../../../index";
import { ControlBar, ValueRow, LabeledControl } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const allRows = makeEmployees(200);
const byId = new Map(allRows.map((r) => [employeeId(r), r]));

// The rowCheckbox slot: a locked row's checkbox says why.
const RowCheckbox = (props: GridRowCheckboxProps<Employee>) => (
    <Tooltip title={props.disabled ? "On leave" : ""}>
        <span>
            <Checkbox
                size="small"
                checked={props.checked}
                indeterminate={props.indeterminate}
                disabled={props.disabled}
                onChange={props.onChange}
                slotProps={{ input: { "aria-label": props.label, tabIndex: -1 } }}
            />
        </span>
    </Tooltip>
);
const SLOTS = { rowCheckbox: RowCheckbox };
const CHECKBOX_COL: GridCheckboxColDef = { width: 56, description: "Select people" };

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", { size: 170 }),
    textColumn("department", { size: 150 }),
    textColumn("role", { size: 170 }),
    textColumn("country", { size: 120 }),
    textColumn("status", { size: 110 }),
];
// Module level: isRowSelectable is read when a row renders, so it stays stable.
const notOnLeave = (row: GridRow<Employee>) => row.original.status !== "On leave";

const SHOWN_NAMES = 8;
const SWITCHES = [
    ["range", "Shift range"],
    ["drag", "Drag select"],
    ["keyboard", "Keyboard"],
    ["multiple", "Multiple rows"],
] as const;

export default function SelectionDemo() {
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    const [clickMode, setClickMode] = useState<RowSelectionClickMode>("replace");
    const [checkboxes, setCheckboxes] = useState(true);
    // Controlled, so the switch's remount keeps sort and page.
    const [sorting, setSorting] = useState<GridState["sorting"]>([]);
    const [pagination, setPagination] = useState<GridState["pagination"]>({
        pageIndex: 0,
        pageSize: 25,
    });
    const [options, setOptions] = useState({
        range: true,
        drag: true,
        keyboard: true,
        multiple: true,
    });
    const [lockLeave, setLockLeave] = useState(false);
    const [headerScope, setHeaderScope] = useState<GridSelectionHeaderScope>("filtered");
    const [grouped, setGrouped] = useState(false);
    const [parents, setParents] = useState(false);
    const [rows, setRows] = useState(allRows);
    const selectionOptions: GridSelectionOptions = {
        clickMode,
        ...options,
        headerScope,
        propagation: { parents },
    };

    // Group rows have ids of their own; the list shows people only.
    const selected = useMemo(
        () =>
            Object.keys(selection)
                .filter((id) => selection[id])
                .flatMap((id) => byId.get(id) ?? []),
        [selection],
    );
    const selectedGroups = Object.keys(selection).filter((id) => selection[id] && !byId.has(id));

    return (
        <>
            <ControlBar>
                <LabeledControl id="selection-click" label="Click">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            aria-labelledby={labelId}
                            value={clickMode}
                            onChange={(_, mode: RowSelectionClickMode | null) =>
                                mode && setClickMode(mode)
                            }
                        >
                            <ToggleButton value="replace">Replace</ToggleButton>
                            <ToggleButton value="toggle">Toggle</ToggleButton>
                            <ToggleButton value="none">None</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                <FormControlLabel
                    label="Checkbox column"
                    control={
                        <Switch checked={checkboxes} onChange={(_, on) => setCheckboxes(on)} />
                    }
                />
                <FormControlLabel
                    label="On leave locked"
                    control={<Switch checked={lockLeave} onChange={(_, on) => setLockLeave(on)} />}
                />
                <LabeledControl id="selection-header" label="Header box">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            aria-labelledby={labelId}
                            value={headerScope}
                            onChange={(_, scope: GridSelectionHeaderScope | null) =>
                                scope && setHeaderScope(scope)
                            }
                        >
                            <ToggleButton value="filtered">Filtered</ToggleButton>
                            <ToggleButton value="page">Page</ToggleButton>
                            <ToggleButton value="all">All</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                <FormControlLabel
                    label="Group by department"
                    control={<Switch checked={grouped} onChange={(_, on) => setGrouped(on)} />}
                />
                <FormControlLabel
                    label="Groups follow their rows"
                    control={<Switch checked={parents} onChange={(_, on) => setParents(on)} />}
                />
                {SWITCHES.map(([key, label]) => (
                    <FormControlLabel
                        key={key}
                        label={label}
                        control={
                            <Switch
                                checked={options[key]}
                                onChange={(_, on) => setOptions((o) => ({ ...o, [key]: on }))}
                            />
                        }
                    />
                ))}
                <Button
                    size="small"
                    variant="outlined"
                    disabled={selected.length === 0}
                    onClick={() => setSelection({})}
                >
                    Clear selection
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={selected.length === 0}
                    // Rows that leave \`data\` leave the selection too.
                    onClick={() => setRows((all) => all.filter((r) => !selection[employeeId(r)]))}
                >
                    Delete selected
                </Button>
            </ControlBar>
            <Stack
                direction="row"
                useFlexGap
                sx={{ alignItems: "center", flexWrap: "wrap", gap: 1, mb: 1.5, minHeight: 32 }}
            >
                <ValueRow label="Selected" value={selected.length} />
                <ValueRow label="Checked groups" value={selectedGroups.length} />
                <Stack
                    component="ul"
                    aria-label="Selected rows"
                    direction="row"
                    useFlexGap
                    sx={{ flexWrap: "wrap", gap: 1, m: 0, p: 0, listStyle: "none" }}
                >
                    {selected.slice(0, SHOWN_NAMES).map((r) => (
                        <li key={r.id}>
                            <Chip size="small" label={\`\${r.id} \${r.name}\`} />
                        </li>
                    ))}
                    {selected.length > SHOWN_NAMES && (
                        <li>
                            <Chip
                                size="small"
                                variant="outlined"
                                label={\`+\${selected.length - SHOWN_NAMES} more\`}
                            />
                        </li>
                    )}
                </Stack>
            </Stack>
            <Grid
                // The checkbox column is fixed when the table is built and rows read
                // isRowSelectable when they render, so both switches remount.
                key={\`\${checkboxes} \${lockLeave} \${grouped}\`}
                data={rows}
                columns={columns}
                getRowId={employeeId}
                rowSelection={selection}
                onRowSelectionChange={setSelection}
                selection={selectionOptions}
                isRowSelectable={lockLeave ? notOnLeave : undefined}
                features={{ selectionColumn: checkboxes }}
                checkboxColDef={CHECKBOX_COL}
                slots={SLOTS}
                sorting={sorting}
                onSortingChange={setSorting}
                pagination={pagination}
                onPaginationChange={setPagination}
                initialGrouping={grouped ? ["department"] : undefined}
                height={480}
            />
        </>
    );
}
`;export{e as default};