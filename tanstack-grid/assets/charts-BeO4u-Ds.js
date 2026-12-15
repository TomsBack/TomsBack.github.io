var e=`import { Button, FormControlLabel, Switch } from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import Grid, {
    numberColumn,
    textColumn,
    type GridApi,
    type GridChartModel,
    type GridColumnDef,
    type OnCellEditCommit,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { seededRandom } from "../../data/d3-random";

interface MonthRow {
    id: string;
    month: string;
    north: number;
    south: number;
    east: number;
    west: number;
}

interface BigRow {
    id: number;
}

interface Order {
    id: string;
    region: string;
    product: string;
    quarter: string;
    amount: number;
}

const REGIONS = ["north", "south", "east", "west"] as const;
const REGION_NAMES = ["North", "South", "East", "West"];
const MONTHS = Array.from({ length: 24 }, (_, i) =>
    new Date(2025, i, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" }),
);

const makeSales = (): MonthRow[] => {
    const random = seededRandom(12);
    return MONTHS.map((month, i) => {
        const season = 1 + 0.25 * Math.sin((i / 12) * 2 * Math.PI);
        const row: MonthRow = { id: String(i), month, north: 0, south: 0, east: 0, west: 0 };
        REGIONS.forEach((r, k) => {
            row[r] = Math.round((40_000 + k * 9_000) * season * (0.85 + random() * 0.3));
        });
        return row;
    });
};

const money = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
const salesColumns: GridColumnDef<MonthRow>[] = [
    textColumn<MonthRow>("month", { header: "Month", size: 120 }),
    ...REGIONS.map((r) =>
        numberColumn<MonthRow>(r, {
            header: r[0].toUpperCase() + r.slice(1),
            size: 120,
            locale: "en-US",
            format: money,
            meta: { editable: true },
        }),
    ),
    numberColumn<MonthRow>((row) => row.north + row.south + row.east + row.west, {
        id: "total",
        header: "Total",
        size: 130,
        locale: "en-US",
        format: money,
    }),
];

const BIG_ROWS = 1_000_000;
let bigRows: BigRow[] | undefined;
const makeBig = () => (bigRows ??= Array.from({ length: BIG_ROWS }, (_, i) => ({ id: i + 1 })));
const wave = (id: number, k: number) =>
    Math.round(500 + 300 * Math.sin(id / (20_000 + k * 7_000)) + ((id * 7919 + k) % 97));
const bigColumns: GridColumnDef<BigRow>[] = [
    numberColumn<BigRow>("id", { header: "Row", size: 100 }),
    ...[0, 1, 2].map((k) =>
        numberColumn<BigRow>((r) => wave(r.id, k), {
            id: \`m\${k}\`,
            header: \`Metric \${k + 1}\`,
            size: 120,
        }),
    ),
];

const PRODUCTS = ["Laptops", "Phones", "Tablets", "Monitors", "Printers"];
const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
const makeOrders = (): Order[] => {
    const random = seededRandom(31);
    return Array.from({ length: 2_000 }, (_, i) => ({
        id: String(i),
        region: REGION_NAMES[Math.floor(random() * REGION_NAMES.length)],
        product: PRODUCTS[Math.floor(random() * PRODUCTS.length)],
        quarter: QUARTERS[Math.floor(random() * QUARTERS.length)],
        amount: Math.round(200 + random() * 1_800),
    }));
};
const orderColumns: GridColumnDef<Order>[] = [
    textColumn<Order>("region", { header: "Region", size: 110 }),
    textColumn<Order>("product", { header: "Product", size: 120 }),
    textColumn<Order>("quarter", { header: "Quarter", size: 100 }),
    numberColumn<Order>("amount", { header: "Amount", size: 120, locale: "en-US", format: money }),
];
const PIVOT_MODEL = {
    rows: ["region"],
    columns: ["quarter"],
    values: [{ field: "amount", aggFunc: "sum" }],
};

type Sheet = "sales" | "pivot" | "big";
const SHEETS = [
    { value: "sales", label: "Sales by month" },
    { value: "pivot", label: "Pivot" },
    { value: "big", label: "1M rows" },
] as const;

const rowId = (r: { id: string | number }) => String(r.id);
const STATUS_BAR = { panels: [{ panel: "aggregation", align: "right" }] } as const;
const FEATURES = { pagination: false, groupingZone: false };
// One quarter of every region: the preset chart.
const PRESET_RANGE = [
    { start: { rowIndex: 0, columnId: "month" }, end: { rowIndex: 11, columnId: "west" } },
];
const LIVE_MS = 10;

export default function ChartsDemo(): JSX.Element {
    const [sheet, setSheet] = useState<Sheet>("sales");
    const [rows, setRows] = useState(makeSales);
    const [live, setLive] = useState(false);
    const [charts, setCharts] = useState<GridChartModel[]>([]);
    const apiRef = useRef<GridApi<MonthRow>>(null);
    const bigApiRef = useRef<GridApi<BigRow>>(null);
    const ordersApiRef = useRef<GridApi<Order>>(null);
    const [orders] = useState(makeOrders);
    const big = useMemo(() => (sheet === "big" ? makeBig() : null), [sheet]);

    const commit = useCallback<OnCellEditCommit<MonthRow>>(({ rowId: id, columnId, value }) => {
        setRows((all) => all.map((r) => (r.id === id ? { ...r, [columnId]: value } : r)));
    }, []);

    // About 100 updates a second through \`updateRows\`, as from a socket.
    useEffect(() => {
        if (!live || sheet !== "pivot") return;
        const random = seededRandom(9);
        const work = new Map(orders.map((o) => [o.id, o]));
        const timer = setInterval(() => {
            const id = String(Math.floor(random() * orders.length));
            const next = { ...work.get(id)!, amount: Math.round(200 + random() * 1_800) };
            work.set(id, next);
            ordersApiRef.current?.updateRows([next]);
        }, LIVE_MS);
        return () => clearInterval(timer);
    }, [live, sheet, orders]);

    useEffect(() => {
        if (!live || sheet !== "sales") return;
        const random = seededRandom(7);
        const work = new Map(rows.map((r) => [r.id, r]));
        const timer = setInterval(() => {
            const id = String(Math.floor(random() * MONTHS.length));
            const region = REGIONS[Math.floor(random() * REGIONS.length)];
            const prev = work.get(id)!;
            const next = {
                ...prev,
                [region]: Math.max(0, Math.round(prev[region] * (0.97 + random() * 0.06))),
            };
            work.set(id, next);
            apiRef.current?.updateRows([next]);
        }, LIVE_MS);
        return () => clearInterval(timer);
        // The feed starts from the rows shown when it is switched on.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, [live, sheet]);

    const options = useMemo(() => ({ onChartModelsChange: setCharts }), []);
    const pickSheet = (next: Sheet) => {
        setSheet(next);
        setLive(false);
        setCharts([]);
    };

    return (
        <>
            <ControlBar>
                <Choices label="Sheet" value={sheet} options={SHEETS} onChange={pickSheet} />
                <FormControlLabel
                    control={<Switch checked={live} onChange={(_, on) => setLive(on)} />}
                    label="Live updates"
                    disabled={sheet === "big"}
                />
                <Button
                    variant="outlined"
                    size="small"
                    onClick={() =>
                        sheet === "sales"
                            ? apiRef.current?.openChart({ ranges: PRESET_RANGE, type: "combo" })
                            : sheet === "pivot"
                              ? ordersApiRef.current?.openChart({ type: "stackedBar" })
                              : bigApiRef.current?.openChart({
                                    ranges: [
                                        {
                                            start: { rowIndex: 0, columnId: "m0" },
                                            end: { rowIndex: BIG_ROWS - 1, columnId: "m2" },
                                        },
                                    ],
                                    type: "line",
                                })
                    }
                >
                    {sheet === "sales"
                        ? "Chart first year"
                        : sheet === "pivot"
                          ? "Chart the pivot"
                          : "Chart every row"}
                </Button>
                <ValueRow label="Open charts" value={charts.length} />
            </ControlBar>
            {sheet === "pivot" ? (
                <Grid
                    key="pivot"
                    apiRef={ordersApiRef}
                    data={orders}
                    columns={orderColumns}
                    getRowId={rowId}
                    height={420}
                    features={FEATURES}
                    initialPivotActive
                    initialPivotModel={PIVOT_MODEL}
                    cellSelection
                    statusBar={STATUS_BAR}
                    chartsIntegration={options}
                />
            ) : big ? (
                <Grid
                    key="big"
                    apiRef={bigApiRef}
                    data={big}
                    columns={bigColumns}
                    getRowId={rowId}
                    height={420}
                    features={FEATURES}
                    cellSelection
                    statusBar={STATUS_BAR}
                    chartsIntegration={options}
                />
            ) : (
                <Grid
                    key="sales"
                    apiRef={apiRef}
                    data={rows}
                    columns={salesColumns}
                    getRowId={rowId}
                    height={420}
                    features={FEATURES}
                    onCellEditCommit={commit}
                    cellSelection
                    statusBar={STATUS_BAR}
                    chartsIntegration={options}
                />
            )}
        </>
    );
}
`;export{e as default};