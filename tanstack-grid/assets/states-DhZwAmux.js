var e=`import PersonSearchIcon from "@mui/icons-material/PersonSearchOutlined";
import { Button, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import { useState, type JSX } from "react";
import Grid, {
    contains,
    matchRules,
    numberColumn,
    textColumn,
    type GridLoadingOverlayVariant,
    type GridNoResultsOverlayProps,
    type GridSlotProps,
    type GridState,
} from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";
import { Choices, ControlBar } from "../../shell/controls";

const ALL_ROWS = makeEmployees(50);
const NO_ROWS: Employee[] = [];

const columns = [
    numberColumn<Employee>("id", { header: "ID", size: 70 }),
    textColumn<Employee>("name"),
    textColumn<Employee>("department"),
    textColumn<Employee>("city"),
];

type DataState = "rows" | "empty" | "loading" | "reloading";
const DATA_STATES: readonly { value: DataState; label: string }[] = [
    { value: "rows", label: "50 rows" },
    { value: "empty", label: "No rows" },
    { value: "loading", label: "Loading" },
    { value: "reloading", label: "Reloading" },
];
const LOADING_STYLES: readonly { value: GridLoadingOverlayVariant; label: string }[] = [
    { value: "skeleton", label: "Skeleton" },
    { value: "linear-progress", label: "Bar" },
    { value: "circular-progress", label: "Spinner" },
];
// The same style with rows on screen and without.
const loadingSlotProps = (variant: GridLoadingOverlayVariant): GridSlotProps<Employee> => ({
    loadingOverlay: { variant, noRowsVariant: variant },
});
type Filters = GridState["columnFilters"];

/** Replaces only the name filter, keeping filters set from the header menus. */
const withNameFilter = (filters: Filters, text: string): Filters => [
    ...filters.filter((f) => f.id !== "name"),
    ...(text ? [{ id: "name", value: matchRules(contains("name", text)) }] : []),
];

/** Both empty views: with no rows at all \`onClear\` is undefined. */
const NoEmployees = ({ onClear }: Partial<GridNoResultsOverlayProps>) => (
    <Stack useFlexGap sx={{ alignItems: "center", gap: 1, py: 6, color: "text.secondary" }}>
        <PersonSearchIcon sx={{ fontSize: 48 }} />
        <Typography variant="body1">No employees</Typography>
        {onClear && (
            <Button size="small" onClick={onClear}>
                Clear filters
            </Button>
        )}
    </Stack>
);
const CUSTOM_EMPTY = { noRowsOverlay: NoEmployees, noResultsOverlay: NoEmployees };

export default function StatesDemo(): JSX.Element {
    const [state, setState] = useState<DataState>("rows");
    const [text, setText] = useState("");
    const [filters, setFilters] = useState<Filters>([]);
    const [customEmpty, setCustomEmpty] = useState(false);
    const [loadingStyle, setLoadingStyle] = useState<GridLoadingOverlayVariant>("skeleton");

    const applyText = (next: string) => {
        setText(next);
        setFilters((all) => withNameFilter(all, next.trim()));
    };
    // A name filter cleared from the header menu or toolbar no longer matches the field.
    const onGridFilters = (next: Filters) => {
        setFilters(next);
        if (!next.some((f) => f.id === "name")) setText("");
    };

    return (
        <>
            <ControlBar>
                <Choices label="Data" value={state} options={DATA_STATES} onChange={setState} />
                <Choices
                    label="Loading style"
                    value={loadingStyle}
                    options={LOADING_STYLES}
                    onChange={setLoadingStyle}
                />
                <TextField
                    size="small"
                    label="Name contains"
                    value={text}
                    onChange={(e) => applyText(e.target.value)}
                />
                <FormControlLabel
                    control={
                        <Switch checked={customEmpty} onChange={(_, on) => setCustomEmpty(on)} />
                    }
                    label="Custom empty state"
                />
            </ControlBar>
            <Grid
                data={state === "rows" || state === "reloading" ? ALL_ROWS : NO_ROWS}
                loading={state === "loading" || state === "reloading"}
                columns={columns}
                height={400}
                initialPageSize={25}
                columnFilters={filters}
                onColumnFiltersChange={onGridFilters}
                slots={customEmpty ? CUSTOM_EMPTY : undefined}
                slotProps={loadingSlotProps(loadingStyle)}
            />
        </>
    );
}
`;export{e as default};