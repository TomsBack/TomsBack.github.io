var e=`import { useCallback, useMemo, useState, type JSX } from "react";

import Grid, {
    dateColumn,
    gridSortModelSelector,
    numberColumn,
    textColumn,
    useGridSelector,
    type GridCellRange,
    type GridStatusBarOptions,
    type GridStatusPanelProps,
    type GridColumnDef,
    type GridState,
    type OnCellEditCommit,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";

interface BudgetRow {
    id: number;
    item: string;
    category: string;
    day: string;
    start: Date;
    units: number | null;
    price: number | null;
}

interface BigRow {
    id: number;
}

const CATEGORIES = ["Hardware", "Software", "Travel", "Training", "Office"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const makeBudget = (): BudgetRow[] =>
    Array.from({ length: 1000 }, (_, i) => ({
        id: i + 1,
        item: \`Item \${i + 1}\`,
        category: CATEGORIES[(i * 7) % CATEGORIES.length],
        day: DAYS[i % DAYS.length],
        start: new Date(2026, 0, 1 + (i % 365)),
        units: (i * 37) % 50,
        price: ((i * 7919) % 20_000) / 100,
    }));

const budgetColumns: GridColumnDef<BudgetRow>[] = [
    textColumn("item", { header: "Item", size: 130, meta: { editable: true } }),
    textColumn("category", {
        header: "Category",
        size: 130,
        meta: { editable: true, editorOptions: CATEGORIES },
    }),
    textColumn("day", { header: "Day", size: 90, meta: { editable: true } }),
    dateColumn("start", { header: "Start", size: 140, locale: "en-US", meta: { editable: true } }),
    numberColumn("units", {
        header: "Units",
        size: 100,
        meta: {
            editable: true,
            validate: (v) =>
                v === null || (typeof v === "number" && v >= 0) ? null : "Need 0 or more",
        },
    }),
    numberColumn("price", {
        header: "Price",
        size: 110,
        locale: "en-US",
        format: { style: "currency", currency: "USD" },
        meta: {
            editable: true,
            validate: (v) =>
                v === null || (typeof v === "number" && v >= 0) ? null : "Need 0 or more",
        },
    }),
    numberColumn<BudgetRow>((r) => (r.units ?? 0) * (r.price ?? 0), {
        id: "total",
        header: "Total",
        size: 120,
        locale: "en-US",
        format: { style: "currency", currency: "USD" },
    }),
];

const BIG_ROWS = 1_000_000;
const BIG_COLUMNS = 1000;
let bigRows: BigRow[] | undefined;
// Rows hold only an id; every cell is computed from it.
const makeBig = () => (bigRows ??= Array.from({ length: BIG_ROWS }, (_, i) => ({ id: i + 1 })));
const cellValue = (id: number, column: number) => ((id * 7919 + column * 104_729) % 10_000) / 10;

const bigColumns = (): GridColumnDef<BigRow>[] => [
    numberColumn<BigRow>("id", { header: "Row", size: 90 }),
    ...Array.from({ length: BIG_COLUMNS - 1 }, (_, i) =>
        numberColumn<BigRow>((r) => cellValue(r.id, i + 1), {
            id: \`c\${i + 1}\`,
            header: \`Metric \${i + 1}\`,
            size: 100,
            format: { maximumFractionDigits: 1 },
        }),
    ),
];

type Size = "budget" | "big";
const SIZES = [
    { value: "budget", label: "Budget, 1,000 rows" },
    { value: "big", label: "1M rows x 1,000 columns" },
] as const;

type ColumnPinning = NonNullable<GridState["columnPinning"]>;
const BUDGET_PINS: ColumnPinning = { start: ["item"], end: ["total"] };
const BIG_PINS: ColumnPinning = { start: ["id"], end: [] };

const lastRange = (ranges: readonly GridCellRange[]) => {
    const last = ranges[ranges.length - 1];
    if (!last) return "None";
    const rows = Math.abs(last.end.rowIndex - last.start.rowIndex) + 1;
    return \`\${rows.toLocaleString("en-US")} rows, \${last.start.columnId} to \${last.end.columnId}\`;
};

const rowId = (r: { id: number }) => String(r.id);

// An app panel: reads the sort through a selector, so only it renders when the sort changes.
const SortPanel = ({ apiRef }: GridStatusPanelProps) => {
    const sorting = useGridSelector(apiRef, gridSortModelSelector);
    return <span>Sort: {sorting.length ? sorting.map((s) => s.id).join(", ") : "None"}</span>;
};
const statusBar: GridStatusBarOptions = {
    panels: [
        { panel: "totalAndFilteredRowCount" },
        { panel: SortPanel, align: "center" },
        { panel: "aggregation", align: "right" },
    ],
};

export default function CellRangesDemo(): JSX.Element {
    const [size, setSize] = useState<Size>("budget");
    const [rows, setRows] = useState(makeBudget);
    const [ranges, setRanges] = useState<readonly GridCellRange[]>([]);
    const big = useMemo(
        () => (size === "big" ? { rows: makeBig(), columns: bigColumns() } : null),
        [size],
    );
    const commit = useCallback<OnCellEditCommit<BudgetRow>>(({ rowId: id, columnId, value }) => {
        setRows((all) => all.map((r) => (String(r.id) === id ? { ...r, [columnId]: value } : r)));
    }, []);
    const pickSize = (next: typeof size) => {
        setSize(next);
        setRanges([]);
    };
    return (
        <>
            <ControlBar>
                <Choices label="Sheet" value={size} options={SIZES} onChange={pickSize} />
                <ValueRow label="Ranges" value={ranges.length} />
                <ValueRow label="Last range" value={lastRange(ranges)} />
            </ControlBar>
            {big ? (
                <Grid
                    key="big"
                    data={big.rows}
                    columns={big.columns}
                    getRowId={rowId}
                    height={520}
                    features={{ pagination: false, groupingZone: false }}
                    initialColumnPinning={BIG_PINS}
                    cellSelection
                    statusBar={statusBar}
                    onCellSelectionModelChange={setRanges}
                />
            ) : (
                <Grid
                    key="budget"
                    data={rows}
                    columns={budgetColumns}
                    getRowId={rowId}
                    height={520}
                    features={{ pagination: false, groupingZone: false }}
                    initialColumnPinning={BUDGET_PINS}
                    onCellEditCommit={commit}
                    cellSelection
                    statusBar={statusBar}
                    cellSelectionModel={ranges}
                    onCellSelectionModelChange={setRanges}
                />
            )}
        </>
    );
}
`;export{e as default};