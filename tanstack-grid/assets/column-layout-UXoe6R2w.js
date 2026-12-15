var e=`import { Button, FormControlLabel, Stack, Switch } from "@mui/material";
import { useRef, useState } from "react";

import Grid, {
    createGridColumnHelper,
    dateColumn,
    numberColumn,
    textColumn,
    type GridApi,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const rows = makeEmployees(200);
const helper = createGridColumnHelper<Employee>();

const columns: GridColumnDef<Employee>[] = [
    helper.group({
        id: "person",
        header: "Person",
        columns: [
            // Stays first: it cannot be dragged, and nothing drops onto it.
            textColumn("name", { size: 170, meta: { disableReorder: true } }),
            textColumn("email", { size: 260 }),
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
    helper.group({
        id: "pay",
        header: "Pay",
        // Its columns may move out of it; the Pay header then shows over each run of them.
        meta: { freeReordering: true },
        columns: [
            numberColumn("salary", {
                size: 130,
                locale: "en-US",
                format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
            }),
            numberColumn("bonus", {
                size: 100,
                locale: "en-US",
                format: { style: "percent" },
                meta: { disableColumnMenu: true },
            }),
            numberColumn("rating", {
                size: 100,
                locale: "en-US",
                format: { minimumFractionDigits: 1 },
                meta: { description: "Last review score, 1 to 5" },
            }),
        ],
    }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
    textColumn("status", {
        size: 120,
        meta: {
            tooltip: ({ row }: { row: Employee }) =>
                \`\${row.name}: \${row.status}, since \${row.startDate.getFullYear()}\`,
        },
    }),
];

const mean = (pick: (r: Employee) => number) => rows.reduce((s, r) => s + pick(r), 0) / rows.length;
// One totals row under the grid: \`alignedGrids\` keeps its columns under the main grid's.
const TOTALS: Employee[] = [
    {
        id: 0,
        name: \`Totals (\${rows.length})\`,
        email: "",
        department: "",
        role: "",
        country: "",
        salary: rows.reduce((s, r) => s + r.salary, 0),
        bonus: mean((r) => r.bonus),
        rating: mean((r) => r.rating),
        startDate: new Date(Math.min(...rows.map((r) => r.startDate.getTime()))),
        status: "",
    },
];
const TOTALS_FEATURES = {
    pagination: false,
    toolbar: false,
    groupingZone: false,
} as const;

const HEADERS = new Map<string, string>();
const collect = (defs: GridColumnDef<Employee>[]) => {
    for (const def of defs) {
        if ("columns" in def && def.columns) collect(def.columns as GridColumnDef<Employee>[]);
        else HEADERS.set(def.id!, String(def.header));
    }
};
collect(columns);

const names = (ids: readonly string[] | undefined) =>
    ids?.length ? ids.map((id) => HEADERS.get(id) ?? id).join(", ") : "None";

const INITIAL_PINNING: GridState["columnPinning"] = { start: ["name"], end: ["status"] };
const SWITCHES = [
    ["columnReorder", "Reorder"],
    ["columnResize", "Resize"],
    ["columnPinning", "Pinning"],
    ["columnChooser", "Column chooser"],
] as const;
type Switches = Record<(typeof SWITCHES)[number][0], boolean>;

export default function ColumnLayoutDemo() {
    const [pinning, setPinning] = useState(INITIAL_PINNING);
    const [visibility, setVisibility] = useState<GridState["columnVisibility"]>({});
    // Controlled, so a feature switch's remount keeps widths and order.
    const [sizing, setSizing] = useState<GridState["columnSizing"]>({});
    const [order, setOrder] = useState<GridState["columnOrder"]>([]);
    const [features, setFeatures] = useState<Switches>({
        columnReorder: true,
        columnResize: true,
        columnPinning: true,
        columnChooser: true,
    });
    const apiRef = useRef<GridApi<Employee>>(null);
    const [fill, setFill] = useState(false);
    const [totals, setTotals] = useState(false);
    const hidden = Object.keys(visibility).filter((id) => visibility[id] === false);

    return (
        <>
            <ControlBar>
                {SWITCHES.map(([key, label]) => (
                    <FormControlLabel
                        key={key}
                        label={label}
                        control={
                            <Switch
                                checked={features[key]}
                                onChange={(_, on) => setFeatures((f) => ({ ...f, [key]: on }))}
                            />
                        }
                    />
                ))}
                <Button size="small" variant="outlined" onClick={() => setVisibility({})}>
                    Show all columns
                </Button>
                <FormControlLabel
                    label="Fill width"
                    control={<Switch checked={fill} onChange={(_, on) => setFill(on)} />}
                />
                <FormControlLabel
                    label="Totals grid"
                    control={<Switch checked={totals} onChange={(_, on) => setTotals(on)} />}
                />
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() => void apiRef.current?.autosizeColumns({ expand: fill })}
                >
                    Fit all widths
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() => apiRef.current?.showColumnMenu("email")}
                >
                    Email menu
                </Button>
                <Button size="small" variant="outlined" onClick={() => setPinning(INITIAL_PINNING)}>
                    Reset pins
                </Button>
            </ControlBar>
            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 3, mb: 1.5 }}>
                <ValueRow label="Pinned left" value={names(pinning.start)} />
                <ValueRow label="Pinned right" value={names(pinning.end)} />
                <ValueRow label="Hidden" value={names(hidden)} />
            </Stack>
            <Grid
                // Features are fixed when the table is built, so a switch remounts the grid.
                key={JSON.stringify(features)}
                data={rows}
                columns={columns}
                getRowId={employeeId}
                apiRef={apiRef}
                features={features}
                columnSizing={sizing}
                onColumnSizingChange={setSizing}
                columnOrder={order}
                onColumnOrderChange={setOrder}
                columnPinning={pinning}
                onColumnPinningChange={setPinning}
                columnVisibility={visibility}
                onColumnVisibilityChange={setVisibility}
                headerActions={{ pin: "inline" }}
                autosizeOptions={{ expand: fill }}
                columnGroupHeaderHeight={32}
                initialPageSize={25}
                height={480}
            />
            {totals && (
                <Grid
                    data={TOTALS}
                    columns={columns}
                    getRowId={employeeId}
                    features={TOTALS_FEATURES}
                    alignedGrids={[apiRef]}
                    columnGroupHeaderHeight={32}
                    height={150}
                    aria-label="Totals"
                />
            )}
        </>
    );
}
`;export{e as default};