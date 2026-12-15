var e=`import {
    Button,
    FormControlLabel,
    Paper,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { useState } from "react";

import Grid, {
    columnsFromRows,
    createColumnarDataSource,
    dataBar,
    dateColumn,
    numberColumn,
    textColumn,
    type DataSource,
    type ConditionalFormatRule,
    type ExportDialogConfig,
    type ExportOptions,
    type GridColumnDef,
    GridToolbarExport,
    GridToolbarQuickFilter,
    useGridApiRef,
} from "../../../index";
import { ControlBar, LabeledControl } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const rows = makeEmployees(200);

// The same rows as a data source: its export runs through the dialog.
const source = createColumnarDataSource<Employee>({
    columns: columnsFromRows(rows),
    getRowId: employeeId,
    worker: false,
});

// The same source without a total: an export counts the rows before it asks.
const noTotal: DataSource<Employee> = {
    getRowId: employeeId,
    fetch: async (request, options) => ({
        ...(await source.fetch(request, options)),
        rowCount: -1,
    }),
    fetchRowRange: async (start, end, request, options) => ({
        ...(await source.fetchRowRange!(start, end, request, options)),
        rowCount: -1,
    }),
};

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", { size: 170 }),
    textColumn("email", { size: 250 }),
    textColumn("department", { size: 150 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
        meta: { excelFormat: "$#,##0" },
    }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

type Mode = "rows" | "source" | "noTotal";

const totalSalary = rows.reduce((sum, r) => sum + r.salary, 0);
const topSalary = Math.max(...rows.map((r) => r.salary));

// The grid's bars and row rule go to Excel as a data bar rule and a styled row.
const SALARY_BARS: ConditionalFormatRule<Employee>[] = [
    { columns: ["salary"], style: dataBar({ min: 0, max: topSalary }) },
];
const ROW_RULES = {
    "top-earner": (row: { original: Employee }) => row.original.salary > topSalary * 0.9,
};
const EXPORT_OPTIONS: ExportOptions = {
    excelOptions: {
        excelStyles: [
            { id: "header", font: { color: "#ffffff" }, interior: { color: "#1976d2" } },
            { id: "top-earner", font: { bold: true }, interior: { color: "#e8f5e9" } },
        ],
    },
    pdfOptions: { title: "Employees", footerText: "Page {page} of {pages}" },
};
const APP_BAR_SX = { display: "flex", alignItems: "center", gap: 1.5, px: 1.5, py: 1, mb: 1 };
const SWITCHES = [
    ["enableSelectedToggle", "Only selected"],
    ["enableColumnPicker", "Column picker"],
    ["enableFilename", "File name"],
] as const;

export default function ExportDemo() {
    const [mode, setMode] = useState<Mode>("rows");
    const [dialog, setDialog] = useState<ExportDialogConfig>({
        enableSelectedToggle: true,
        enableColumnPicker: true,
        enableFilename: true,
    });
    const apiRef = useGridApiRef<Employee>();
    const shared = {
        columns,
        initialPageSize: 25,
        height: 480,
        exportDialog: dialog,
        apiRef,
        features: { quickFilter: true },
        conditionalFormatting: SALARY_BARS,
        rowClassRules: ROW_RULES,
        exportOptions: EXPORT_OPTIONS,
    } as const;

    return (
        <>
            <ControlBar>
                <LabeledControl id="export-source" label="Rows from">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            aria-labelledby={labelId}
                            value={mode}
                            onChange={(_, next: Mode | null) => next && setMode(next)}
                        >
                            <ToggleButton value="rows">Array</ToggleButton>
                            <ToggleButton value="source">Data source</ToggleButton>
                            <ToggleButton value="noTotal">No total</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                {mode !== "rows" &&
                    SWITCHES.map(([key, label]) => (
                        <FormControlLabel
                            key={key}
                            label={label}
                            control={
                                <Switch
                                    checked={dialog[key] !== false}
                                    onChange={(_, on) => setDialog((d) => ({ ...d, [key]: on }))}
                                />
                            }
                        />
                    ))}
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() =>
                        void apiRef.current?.exportRows("xlsx", {
                            fileName: "employees",
                            headerRows: [["Employees"], [new Date().toLocaleDateString("en-US")]],
                            footerRows: [["Total salary", null, null, null, totalSalary]],
                        })
                    }
                >
                    Excel with title
                </Button>
            </ControlBar>
            {/* The toolbar's parts outside the grid, as an app bar would hold them. */}
            <Paper variant="outlined" component="header" aria-label="App bar" sx={APP_BAR_SX}>
                <Typography variant="subtitle2" sx={{ flex: 1 }}>
                    Employees
                </Typography>
                <GridToolbarQuickFilter apiRef={apiRef} />
                <GridToolbarExport apiRef={apiRef} />
            </Paper>
            {mode === "rows" ? (
                <Grid key="rows" data={rows} getRowId={employeeId} {...shared} />
            ) : (
                // One page holds every row: "Only selected" sees loaded rows only (a known gap).
                <Grid
                    key={mode}
                    dataSource={mode === "source" ? source : noTotal}
                    {...shared}
                    initialPageSize={200}
                />
            )}
        </>
    );
}
`;export{e as default};