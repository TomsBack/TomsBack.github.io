var e=`import { Box } from "@mui/material";
import { useEffect, useMemo, useState, type JSX } from "react";

import {
    createIdbDataSource,
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type DataSource,
    type GridColumnDef,
    type GridPivotModel,
} from "../../../index";
import { Choices, ControlBar, Progress } from "../../shell/controls";
import { inSlices, rowsParam } from "../../data/d3-random";
import { fillPivotSales, SALES_INTERN_HINTS, SALES_SCHEMA, type PivotSale } from "./pivotSales";

const MEMORY_ROWS = rowsParam(1_000_000);
// \`?rows=N\` shrinks both sources, for e2e.
const IDB_ROWS = rowsParam(10_000_000);
const SLICE = 50_000;

const money = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
const columns: GridColumnDef<PivotSale>[] = [
    numberColumn<PivotSale>("id", { header: "Order", size: 100 }),
    textColumn<PivotSale>("region", { size: 110 }),
    textColumn<PivotSale>("country", { size: 120 }),
    textColumn<PivotSale>("category", { size: 130 }),
    textColumn<PivotSale>("product", { size: 140 }),
    textColumn<PivotSale>("channel", { size: 110 }),
    numberColumn<PivotSale>("quantity", { size: 100 }),
    numberColumn<PivotSale>("price", { size: 110, locale: "en-US", format: money }),
    numberColumn<PivotSale>("revenue", { size: 130, locale: "en-US", format: money }),
    dateColumn<PivotSale>("date", {
        header: "Order date",
        size: 130,
        locale: "en-US",
        format: { dateStyle: "medium", timeZone: "UTC" },
    }),
];

const PRESETS = {
    regionMonth: {
        rows: ["region"],
        columns: ["date-year", "date-month"],
        values: [{ field: "revenue", aggFunc: "sum" }],
    },
    topProducts: {
        rows: ["category", "product"],
        columns: [],
        values: [
            { field: "revenue", aggFunc: "sum" },
            { field: "quantity", aggFunc: "sum", displayName: "Units" },
            { field: "id", aggFunc: "count", displayName: "Orders" },
        ],
    },
    yearOverYear: {
        rows: ["date-month"],
        columns: ["date-year"],
        values: [{ field: "revenue", aggFunc: "sum" }],
    },
} satisfies Record<string, GridPivotModel>;
type Preset = keyof typeof PRESETS | "custom";

// A model changed in the panel matches none: no preset shows selected.
const PRESET_CHOICES: readonly { value: Preset; label: string }[] = [
    { value: "regionMonth", label: "Region by month" },
    { value: "topProducts", label: "Top products" },
    { value: "yearOverYear", label: "Year over year" },
];

const SOURCES = [
    { value: "memory", label: "1M in memory" },
    { value: "idb", label: "10M in IndexedDB" },
] as const;
type Source = (typeof SOURCES)[number]["value"];

const presetOf = (model: GridPivotModel): Preset =>
    (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find(
        (k) => JSON.stringify(PRESETS[k]) === JSON.stringify(model),
    ) ?? "custom";

const FEATURES = { pivot: true } as const;
const saleId = (s: PivotSale) => String(s.id);

const useMemoryRows = (on: boolean) => {
    const [rows, setRows] = useState<PivotSale[] | null>(null);
    const [generated, setGenerated] = useState(0);
    useEffect(() => {
        if (!on || rows) return;
        const abort = new AbortController();
        const target = Array.from<PivotSale>({ length: MEMORY_ROWS });
        void inSlices(
            MEMORY_ROWS,
            SLICE,
            (s, e) => fillPivotSales(target, s, e),
            setGenerated,
            abort.signal,
        ).then((done) => {
            if (done) setRows(target);
        });
        return () => abort.abort();
    }, [on, rows]);
    return { rows, generated };
};

const useIdbSource = (on: boolean) => {
    const [source, setSource] = useState<DataSource<PivotSale> | null>(null);
    useEffect(() => {
        if (!on) return;
        const next = createIdbDataSource<PivotSale>({
            rowCount: IDB_ROWS,
            databaseName: \`tg-demo-pivot-\${IDB_ROWS}\`,
            storeName: "sales",
            version: "v1",
            getRowId: (s) => String(s.id),
            workerFactory: () =>
                new Worker(new URL("./salesWorker.ts", import.meta.url), { type: "module" }),
            ingestBatchSize: 50_000,
            schemaHint: SALES_SCHEMA,
            internHints: SALES_INTERN_HINTS,
        });
        next.prewarm?.().catch(() => {});
        // oxlint-disable-next-line react/set-state-in-effect -- the source holds workers: built and disposed with the effect
        setSource(next);
        return () => {
            next.dispose?.();
            setSource(null);
        };
    }, [on]);
    return source;
};

export default function PivotDemo(): JSX.Element {
    const [source, setSource] = useState<Source>("memory");
    const [pivotModel, setPivotModel] = useState<GridPivotModel>(PRESETS.regionMonth);
    const [pivotActive, setPivotActive] = useState(true);
    const memory = useMemoryRows(source === "memory");
    const idb = useIdbSource(source === "idb");
    const preset = useMemo(() => presetOf(pivotModel), [pivotModel]);

    const pivotProps = {
        columns,
        features: FEATURES,
        pivotModel,
        onPivotModelChange: setPivotModel,
        pivotActive,
        onPivotActiveChange: setPivotActive,
        height: 680,
    };

    return (
        <Box>
            <ControlBar>
                <Choices label="Rows" value={source} options={SOURCES} onChange={setSource} />
                <Choices
                    label="View"
                    value={preset}
                    options={PRESET_CHOICES}
                    onChange={(next) => {
                        if (next === "custom") return;
                        setPivotModel(PRESETS[next]);
                        setPivotActive(true);
                    }}
                />
            </ControlBar>
            {source === "memory" ? (
                <>
                    {memory.rows === null && (
                        <Progress label="Generated" done={memory.generated} total={MEMORY_ROWS} />
                    )}
                    <Grid
                        key="memory"
                        data={memory.rows ?? []}
                        loading={memory.rows === null}
                        getRowId={saleId}
                        {...pivotProps}
                    />
                </>
            ) : (
                idb && <Grid key="idb" dataSource={idb} {...pivotProps} />
            )}
        </Box>
    );
}
`;export{e as default};