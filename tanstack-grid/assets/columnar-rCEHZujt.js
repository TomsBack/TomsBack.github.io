var e=`import { Box } from "@mui/material";
import { useEffect, useState, type JSX } from "react";

import {
    booleanColumn,
    createColumnarDataSource,
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type ColumnarInput,
    type DataSource,
    type GridColumnDef,
    type GridPivotModel,
} from "../../../index";
import { Choices, ControlBar, Progress } from "../../shell/controls";
import { rowsParam } from "../../data/d3-random";
import { generateTrades, type Trade } from "../../data/d3-trades";

const ROW_COUNT = rowsParam(5_000_000);

const columns: GridColumnDef<Trade>[] = [
    numberColumn<Trade>("id", { header: "ID", size: 110 }),
    textColumn<Trade>("symbol", { size: 120 }),
    textColumn<Trade>("sector", { size: 130 }),
    textColumn<Trade>("exchange", { size: 120 }),
    numberColumn<Trade>("price", { format: { style: "currency", currency: "USD" } }),
    numberColumn<Trade>("volume"),
    dateColumn<Trade>("tradeDate", { format: { dateStyle: "medium", timeZone: "UTC" } }),
    booleanColumn<Trade>("settled", { size: 130 }),
];

const FILTER_WORKERS = [0, 2, 4].map((n) => ({ value: n, label: String(n) }));
const HEADER_ACTIONS = { filter: "inline" } as const;
const FEATURES = { quickFilter: true } as const;
const PAGE_SIZES = [100, 1000, { label: "All", value: ROW_COUNT }];
const tradeId = (t: Trade) => String(t.id);
const VIEWS = [
    { value: "rows", label: "Rows" },
    { value: "pivot", label: "Pivot" },
];
// Volume and average price per sector and exchange, by trade year: computed in the worker.
const PIVOT: GridPivotModel = {
    rows: ["sector", "exchange"],
    columns: ["tradeDate-year"],
    values: [
        { field: "volume", aggFunc: "sum" },
        { field: "price", aggFunc: "avg" },
    ],
};

export default function ColumnarDemo(): JSX.Element {
    const [data, setData] = useState<Record<string, ColumnarInput> | null>(null);
    const [generated, setGenerated] = useState(0);
    const [parallel, setParallel] = useState(2);
    const [view, setView] = useState("rows");
    const [built, setBuilt] = useState<{ parallel: number; source: DataSource<Trade> } | null>(
        null,
    );

    useEffect(() => {
        const abort = new AbortController();
        void generateTrades(ROW_COUNT, setGenerated, abort.signal).then((columns) => {
            if (columns) setData(columns);
        });
        return () => abort.abort();
    }, []);

    // The creator owns the source: a new worker count builds a new one over the same arrays.
    useEffect(() => {
        if (!data) return;
        const source = createColumnarDataSource<Trade>({
            columns: data,
            getRowId: tradeId,
            parallelWorkers: parallel,
        });
        // oxlint-disable-next-line react/set-state-in-effect -- the source holds workers: built and disposed with the effect
        setBuilt({ parallel, source });
        return () => source.dispose?.();
    }, [data, parallel]);

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Filter workers"
                    value={parallel}
                    options={FILTER_WORKERS}
                    onChange={setParallel}
                />
                <Choices label="View" value={view} options={VIEWS} onChange={setView} />
            </ControlBar>
            {!data && <Progress label="Generated" done={generated} total={ROW_COUNT} />}
            {built?.parallel === parallel && (
                <Grid
                    key={parallel}
                    dataSource={built.source}
                    columns={columns}
                    initialPageSize={100}
                    rowsPerPageOptions={PAGE_SIZES}
                    headerActions={HEADER_ACTIONS}
                    features={FEATURES}
                    pivotActive={view === "pivot"}
                    initialPivotModel={PIVOT}
                    height={560}
                />
            )}
        </Box>
    );
}
`;export{e as default};