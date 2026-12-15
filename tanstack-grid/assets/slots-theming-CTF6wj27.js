var e=`import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import ArrowDropUpIcon from "@mui/icons-material/ArrowDropUp";
import { FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { type JSX, useMemo, useState } from "react";
import Grid, {
    GridBodyCell,
    GridFooter,
    gridClasses,
    numberColumn,
    textColumn,
    useGridApiContext,
    useGridEvent,
    type GridCellSlotProps,
    type GridFooterProps,
    type GridSlots,
} from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";

const rows = makeEmployees(60);

const columns = [
    numberColumn<Employee>("id", { header: "ID", size: 80 }),
    textColumn<Employee>("name"),
    textColumn<Employee>("department"),
    textColumn<Employee>("city"),
];

const EmptyOverlay = () => (
    <Stack sx={{ alignItems: "center", justifyContent: "center", py: 6 }}>
        <Typography variant="h6">No employees</Typography>
    </Stack>
);

// A footer slot that listens to the grid's events; subscribing never renders the grid again.
const EventFooter = (props: GridFooterProps<Employee>) => {
    const apiRef = useGridApiContext<Employee>();
    const [last, setLast] = useState("None");
    useGridEvent(apiRef, "cellClick", ({ row, colDef }) =>
        setLast(\`Cell clicked: \${String(colDef.header)}, \${row.name}\`),
    );
    useGridEvent(apiRef, "columnHeaderClick", ({ colDef }) =>
        setLast(\`Header clicked: \${String(colDef.header)}\`),
    );
    useGridEvent(apiRef, "columnWidthChange", ({ colDef, width }) =>
        setLast(\`Column resized: \${String(colDef.header)}, \${Math.round(width)} px\`),
    );
    useGridEvent(apiRef, "menuOpen", ({ field }) => {
        const header = apiRef.current?.table.getColumn(field)?.columnDef.header;
        setLast(\`Menu opened: \${String(header ?? field)}\`);
    });
    return (
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
            <Typography variant="body2" sx={{ px: 2 }}>
                Last event: {last}
            </Typography>
            <GridFooter {...props} />
        </Stack>
    );
};

// A \`cell\` slot: the default cell, with a class on the name column.
const NameCell = (props: GridCellSlotProps<Employee>) => (
    <GridBodyCell
        {...props}
        className={props.cell.column.id === "name" ? "demo-name-cell" : undefined}
    />
);
const ROW_PROPS = { row: { "data-kind": "employee" } };

const ICONS: GridSlots<Employee> = {
    columnSortedAscendingIcon: ArrowDropUpIcon,
    columnSortedDescendingIcon: ArrowDropDownIcon,
};

export default function SlotsThemingDemo(): JSX.Element {
    const outer = useTheme();
    const [stripes, setStripes] = useState(true);
    const [lines, setLines] = useState(true);
    const [icons, setIcons] = useState(true);
    const [empty, setEmpty] = useState(false);
    const [cells, setCells] = useState(false);
    // The grid's theme entry: defaults, per-part styles and a compact variant.
    const theme = useMemo(
        () =>
            createTheme(outer, {
                palette: {
                    grid: { rowStripe: outer.palette.mode === "dark" ? "#1e2630" : "#f3f7fb" },
                },
                components: {
                    TanstackGrid: {
                        defaultProps: { density: "compact", initialPageSize: 25 },
                        styleOverrides: {
                            columnHeader: { textTransform: "uppercase", letterSpacing: "0.04em" },
                            columnHeaderTitle: { fontWeight: 700 },
                            virtualScroller: { borderRadius: 8 },
                            footerContainer: { borderTop: "1px solid", borderColor: "divider" },
                        },
                        variants: [
                            {
                                props: { density: "compact" },
                                style: {
                                    [\`& .\${gridClasses.toolbarContainer}\`]: { minHeight: 44 },
                                },
                            },
                        ],
                    },
                },
            }),
        [outer],
    );
    const toggle = (label: string, on: boolean, set: (v: boolean) => void) => (
        <FormControlLabel
            control={<Switch checked={on} onChange={(e) => set(e.target.checked)} />}
            label={label}
        />
    );
    return (
        <Stack spacing={1}>
            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap" }}>
                {toggle("Stripes", stripes, setStripes)}
                {toggle("Column lines", lines, setLines)}
                {toggle("Custom sort icons", icons, setIcons)}
                {toggle("Empty", empty, setEmpty)}
                {toggle("Custom cells", cells, setCells)}
            </Stack>
            <ThemeProvider theme={theme}>
                <Grid
                    data={empty ? [] : rows}
                    columns={columns}
                    height={480}
                    stripedRows={stripes}
                    showCellVerticalBorder={lines}
                    showColumnVerticalBorder={lines}
                    slots={{
                        noRowsOverlay: EmptyOverlay,
                        footer: EventFooter,
                        ...(icons ? ICONS : {}),
                        ...(cells ? { cell: NameCell } : {}),
                    }}
                    slotProps={{
                        toolbar: {
                            startContent: <Typography variant="subtitle2">Team</Typography>,
                        },
                        ...ROW_PROPS,
                    }}
                    classes={{ root: "demo-slots-grid" }}
                    sx={{
                        "& .tg-container": { borderColor: "primary.main" },
                        "& .demo-name-cell": { fontWeight: 700, color: "primary.main" },
                    }}
                />
            </ThemeProvider>
        </Stack>
    );
}
`;export{e as default};