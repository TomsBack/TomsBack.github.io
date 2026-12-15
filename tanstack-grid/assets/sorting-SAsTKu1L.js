var e=`import { FormControlLabel, MenuItem, Stack, Switch, TextField } from "@mui/material";
import { useState, type JSX } from "react";
import Grid, {
    numberColumn,
    textColumn,
    type GridSortDirection,
    type GridState,
} from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";
import { ControlBar, ValueRow } from "../../shell/controls";

const rows = makeEmployees(300);

const columns = [
    numberColumn<Employee>("id", { header: "ID", size: 70 }),
    textColumn<Employee>("name"),
    textColumn<Employee>("department"),
    textColumn<Employee>("city"),
    numberColumn<Employee>("salary", {
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
        // Pay reads best high first, whatever the grid's click order.
        meta: { sortingOrder: ["desc", "asc", null] },
    }),
];

const CLICK_ORDERS: Record<string, { label: string; order?: GridSortDirection[] }> = {
    default: { label: "Up, down, off" },
    descFirst: { label: "Down, up, off", order: ["desc", "asc", null] },
    neverOff: { label: "Up, down", order: ["asc", "desc"] },
};

type Sorting = GridState["sorting"];

const INITIAL_SORTS: Record<string, { label: string; sorting: Sorting }> = {
    none: { label: "None", sorting: [] },
    salary: { label: "Salary, high first", sorting: [{ id: "salary", desc: true }] },
    deptName: {
        label: "Department, then name",
        sorting: [
            { id: "department", desc: false },
            { id: "name", desc: false },
        ],
    },
};

const headerOf = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);
const describe = (sorting: Sorting) =>
    sorting.length === 0
        ? "None"
        : sorting.map((s) => \`\${headerOf(s.id)} \${s.desc ? "▼" : "▲"}\`).join(", ");

export default function SortingDemo(): JSX.Element {
    const [initial, setInitial] = useState("salary");
    const [enabled, setEnabled] = useState(true);
    const [sorting, setSorting] = useState<Sorting>(INITIAL_SORTS.salary.sorting);
    const [maxColumns, setMaxColumns] = useState(0);
    const [removal, setRemoval] = useState(true);
    const [clickOrder, setClickOrder] = useState("default");

    return (
        <>
            <ControlBar>
                <TextField
                    select
                    size="small"
                    label="Initial sort"
                    value={initial}
                    onChange={(e) => {
                        setInitial(e.target.value);
                        setSorting(INITIAL_SORTS[e.target.value].sorting);
                    }}
                    sx={{ minWidth: 220 }}
                >
                    {Object.entries(INITIAL_SORTS).map(([key, { label }]) => (
                        <MenuItem key={key} value={key}>
                            {label}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    select
                    size="small"
                    label="Click order"
                    value={clickOrder}
                    onChange={(e) => setClickOrder(e.target.value)}
                    sx={{ minWidth: 160 }}
                >
                    {Object.entries(CLICK_ORDERS).map(([key, { label }]) => (
                        <MenuItem key={key} value={key}>
                            {label}
                        </MenuItem>
                    ))}
                </TextField>
                <FormControlLabel
                    control={
                        <Switch
                            checked={enabled}
                            onChange={(_, on) => {
                                setEnabled(on);
                                setSorting(INITIAL_SORTS[initial].sorting);
                            }}
                        />
                    }
                    label="Sorting"
                />
                <TextField
                    select
                    size="small"
                    label="Most sorted columns"
                    value={maxColumns}
                    onChange={(e) => setMaxColumns(Number(e.target.value))}
                    sx={{ minWidth: 180 }}
                >
                    <MenuItem value={0}>No limit</MenuItem>
                    <MenuItem value={1}>1</MenuItem>
                    <MenuItem value={2}>2</MenuItem>
                </TextField>
                <FormControlLabel
                    control={<Switch checked={removal} onChange={(_, on) => setRemoval(on)} />}
                    label="Third click unsorts"
                />
                <Stack useFlexGap sx={{ gap: 0.5 }}>
                    <ValueRow label="Sort" value={enabled ? describe(sorting) : "Off"} />
                </Stack>
            </ControlBar>
            <Grid
                // Features and initial state are read once, so a new choice builds a new grid.
                key={\`\${initial}-\${enabled}\`}
                data={rows}
                columns={columns}
                height={480}
                initialPageSize={25}
                features={{ sorting: enabled }}
                initialSorting={INITIAL_SORTS[initial].sorting}
                onSortingChange={setSorting}
                // Read by value, so an inline object is fine.
                sortingOptions={{
                    multiple: maxColumns !== 1,
                    maxColumns: maxColumns || undefined,
                    removal,
                }}
                sortingOrder={CLICK_ORDERS[clickOrder].order}
            />
        </>
    );
}
`;export{e as default};