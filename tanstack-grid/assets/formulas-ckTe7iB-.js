var e=`import { Box, FormControlLabel, Switch, TextField } from "@mui/material";
import { useEffect, useMemo, useState, type JSX } from "react";

import {
    computeFormulaColumns,
    createFormulaEngine,
    Grid,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type GridFormulaEngine,
} from "../../../index";
import { ControlBar, Progress, ValueRow } from "../../shell/controls";
import { inSlices, rowsParam } from "../../data/d3-random";
import { fillSales, type Sale } from "../../data/d3-sales";

const ROW_COUNT = rowsParam(1_000_000);
const SLICE = 50_000;
const COLUMNS = [
    "id",
    "region",
    "product",
    "quantity",
    "price",
    "total",
    "share",
    "productRows",
    "grand",
];
const COMPUTED = {
    share: "=[@total]/[@grand]",
    productRows: "=COUNTIF([product],[@product])",
    grand: "=SUM([total])",
};
const FIRST_TOTAL = "=[@quantity]*[@price]";

const saleId = (s: Sale) => String(s.id);
const usd = { style: "currency", currency: "USD" } as const;
const ms = (t: number) => \`\${Math.round(t)} ms\`;

function columnsFor(engine: GridFormulaEngine<Sale>): GridColumnDef<Sale>[] {
    const computed = (field: string) => engine.accessor(field) as (row: Sale) => unknown;
    return [
        numberColumn<Sale>("id", { header: "ID", size: 100 }),
        textColumn<Sale>("region", { size: 120 }),
        textColumn<Sale>("product", { size: 130 }),
        numberColumn<Sale>("quantity"),
        numberColumn<Sale>("price", { format: usd }),
        numberColumn<Sale>(computed("total"), { id: "total", header: "Total", format: usd }),
        numberColumn<Sale>(computed("share"), {
            id: "share",
            header: "Share",
            format: { style: "percent", maximumFractionDigits: 5 },
        }),
        numberColumn<Sale>(computed("productRows"), {
            id: "productRows",
            header: "Rows of product",
        }),
    ];
}

export default function FormulasDemo(): JSX.Element {
    const [rows, setRows] = useState<Sale[] | null>(null);
    const [generated, setGenerated] = useState(0);
    const [engine, setEngine] = useState<GridFormulaEngine<Sale> | null>(null);
    const [draft, setDraft] = useState(FIRST_TOTAL);
    const [inWorker, setInWorker] = useState(false);
    const [timing, setTiming] = useState("");
    const [grand, setGrand] = useState(0);
    const apiRef = useGridApiRef<Sale>();

    useEffect(() => {
        const abort = new AbortController();
        const target = Array.from<Sale>({ length: ROW_COUNT });
        void inSlices(
            ROW_COUNT,
            SLICE,
            (s, e) => fillSales(target, s, e),
            setGenerated,
            abort.signal,
        ).then((done) => {
            if (!done) return;
            const t = performance.now();
            const e = createFormulaEngine<Sale>({
                rows: target,
                columns: COLUMNS,
                getRowId: saleId,
                formulaFields: [],
                computed: { total: FIRST_TOTAL, ...COMPUTED },
            });
            setTiming(\`Every column computed in \${ms(performance.now() - t)}\`);
            setGrand(e.getValueAt(0, "grand") as number);
            setEngine(e);
            setRows(target);
        });
        return () => abort.abort();
    }, []);

    const columns = useMemo(() => (engine ? columnsFor(engine) : []), [engine]);

    const apply = async () => {
        if (!engine || !rows) return;
        const t = performance.now();
        if (inWorker) {
            const results = await computeFormulaColumns({
                rows,
                columns: COLUMNS,
                computed: { total: draft },
                priority: { from: 0, to: 99 },
                onWindow: () =>
                    setTiming(\`First rows from the worker in \${ms(performance.now() - t)}\`),
            });
            engine.adoptComputedColumn("total", draft, results.total);
            setTiming(\`Worker: \${ms(performance.now() - t)} with the dependent columns\`);
        } else {
            engine.setComputedColumn("total", draft);
            engine.recompute();
            setTiming(\`Recomputed in \${ms(performance.now() - t)}\`);
        }
        setGrand(engine.getValueAt(0, "grand") as number);
        apiRef.current?.rebuildRows();
    };

    return (
        <Box>
            <ControlBar>
                <TextField
                    size="small"
                    label="Total ="
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") void apply();
                    }}
                    sx={{ minWidth: 320 }}
                    slotProps={{ htmlInput: { spellCheck: false, "aria-label": "Total formula" } }}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={inWorker}
                            onChange={(e) => setInWorker(e.target.checked)}
                        />
                    }
                    label="Compute in a worker"
                />
                <ValueRow label="Timing" value={timing} />
                <ValueRow label="=SUM([total])" value={grand.toLocaleString("en-US", usd)} />
            </ControlBar>
            {rows === null && <Progress label="Generated" done={generated} total={ROW_COUNT} />}
            <Grid
                data={rows ?? []}
                loading={rows === null}
                columns={columns}
                getRowId={saleId}
                apiRef={apiRef}
                initialPageSize={100}
                height={560}
            />
        </Box>
    );
}
`;export{e as default};