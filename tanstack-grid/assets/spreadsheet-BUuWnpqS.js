var e=`import { useCallback, useEffect, useRef, useState, type JSX } from "react";

import Grid, {
    csCZ,
    enUS,
    numberColumn,
    textColumn,
    type GridApi,
    type GridCellRange,
    type GridColumnDef,
    type OnCellEditCommit,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";

type Cell = number | string | null;

interface SheetRow {
    id: number;
    item: string;
    category: string;
    q1: Cell;
    q2: Cell;
    q3: Cell;
    q4: Cell;
}

const QUARTERS = ["q1", "q2", "q3", "q4"] as const;
const LETTERS = ["C", "D", "E", "F"];

// Columns A to G: Item, Category, Q1 to Q4, Total. Rows 1 to 8 are budget lines.
const LINES: [string, string, number, number, number, number][] = [
    ["Rent", "Office", 3600, 3600, 3900, 3900],
    ["Salaries", "People", 42000, 43500, 44000, 46500],
    ["Laptops", "Hardware", 6400, 0, 3200, 1600],
    ["Cloud", "Software", 2100, 2300, 2450, 2600],
    ["Licenses", "Software", 1800, 1800, 1950, 1950],
    ["Travel", "People", 2500, 4100, 1200, 3800],
    ["Training", "People", 900, 1500, 600, 2200],
    ["Marketing", "Sales", 5200, 4800, 6100, 7400],
];

const perQuarter = (formula: (col: string) => string) =>
    Object.fromEntries(QUARTERS.map((q, i) => [q, formula(LETTERS[i])])) as Record<
        (typeof QUARTERS)[number],
        string
    >;

const makeSheet = (): SheetRow[] => [
    ...LINES.map(([item, category, q1, q2, q3, q4], i) => ({
        id: i + 1,
        item,
        category,
        q1,
        q2,
        q3,
        q4,
    })),
    { id: 9, item: "Total", category: "", ...perQuarter((c) => \`=SUM(\${c}1:\${c}8)\`) },
    {
        id: 10,
        item: "Average",
        category: "",
        ...perQuarter((c) => \`=ROUND(AVERAGE(\${c}1:\${c}8), 0)\`),
    },
    {
        id: 11,
        item: "Software",
        category: "",
        ...perQuarter((c) => \`=SUMIF($B$1:$B$8, "Software", \${c}1:\${c}8)\`),
    },
    {
        id: 12,
        item: "Rent",
        category: "",
        ...perQuarter((c) => \`=XLOOKUP("Rent", $A$1:$A$8, \${c}1:\${c}8)\`),
    },
    { id: 13, item: "Seats", category: "", q1: 40, q2: 42, q3: null, q4: 45 },
    {
        id: 14,
        item: "Cost per seat",
        category: "",
        ...perQuarter((c) => \`=ROUND(\${c}9/\${c}13, 2)\`),
    },
];

const money = { maximumFractionDigits: 2 };

const columns: GridColumnDef<SheetRow>[] = [
    textColumn("item", { header: "Item", size: 150, meta: { editable: true } }),
    textColumn("category", { header: "Category", size: 120, meta: { editable: true } }),
    ...QUARTERS.map((q) =>
        numberColumn<SheetRow>(q, {
            header: q.toUpperCase(),
            size: 120,
            format: money,
            meta: { editable: true },
        }),
    ),
    numberColumn<SheetRow>(() => null, {
        id: "total",
        header: "Total",
        size: 130,
        format: money,
        meta: { formula: "=[@q1]+[@q2]+[@q3]+[@q4]" },
    }),
];

const LOCALES = [
    { value: "en-US", label: "English" },
    { value: "cs-CZ", label: "Čeština" },
] as const;
const VIEWS = [
    { value: "values", label: "Values" },
    { value: "formulas", label: "Formulas" },
] as const;

const rowId = (r: SheetRow) => String(r.id);
// Numbered as formulas count rows: B3 is the third row of data.
const ROW_NUMBERS = { order: "data" } as const;

// Item and Total of the eight budget lines: the computed totals, live as quarters change.
const TOTALS: GridCellRange[] = [
    { start: { rowIndex: 0, columnId: "item" }, end: { rowIndex: 7, columnId: "item" } },
    { start: { rowIndex: 0, columnId: "total" }, end: { rowIndex: 7, columnId: "total" } },
];
const CHART_TITLE = { "en-US": "Total by line", "cs-CZ": "Celkem podle položky" } as const;
const CHARTS = { dock: "docked" } as const;

export default function SpreadsheetDemo(): JSX.Element {
    const [rows, setRows] = useState(makeSheet);
    const [locale, setLocale] = useState<(typeof LOCALES)[number]["value"]>("en-US");
    const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("values");
    const apiRef = useRef<GridApi<SheetRow>>(null);
    const chartId = useRef<string | null>(null);
    const title = CHART_TITLE[locale];
    useEffect(() => {
        const api = apiRef.current;
        const id = api?.openChart({ ranges: TOTALS, type: "bar", legend: false }) ?? null;
        chartId.current = id;
        return () => {
            if (id) api?.closeChart(id);
            chartId.current = null;
        };
    }, []);
    // Runs after the open above on mount, so the chart gets its title in the grid's language.
    useEffect(() => {
        if (chartId.current) apiRef.current?.updateChart(chartId.current, { title });
    }, [title]);
    const commit = useCallback<OnCellEditCommit<SheetRow>>(({ rowId: id, columnId, value }) => {
        setRows((all) => all.map((r) => (String(r.id) === id ? { ...r, [columnId]: value } : r)));
    }, []);
    return (
        <>
            <ControlBar>
                <Choices label="Language" value={locale} options={LOCALES} onChange={setLocale} />
                <Choices label="Cells show" value={view} options={VIEWS} onChange={setView} />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={rowId}
                locale={locale === "cs-CZ" ? csCZ : enUS}
                height={560}
                features={{ pagination: false, groupingZone: false, sorting: false }}
                formulas={{
                    showFormulas: view === "formulas",
                    onShowFormulasChange: (show) => setView(show ? "formulas" : "values"),
                }}
                cellSelection
                rowNumbers={ROW_NUMBERS}
                onCellEditCommit={commit}
                chartsIntegration={CHARTS}
                apiRef={apiRef}
                aria-label="Budget sheet"
            />
        </>
    );
}
`;export{e as default};