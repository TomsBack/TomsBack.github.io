var e=`import {
    Box,
    Button,
    FormControlLabel,
    Slider,
    Stack,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import {
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type ColumnarEngineChange,
    type ColumnarEngineMode,
    type ColumnarEngineState,
    type GridApi,
    type GridColumnDef,
    type GridRow,
} from "../../../index";
import { Choices, ControlBar, Progress, ValueRow } from "../../shell/controls";
import { inSlices, integer, rowsParam } from "../../data/d3-random";
import { fillSales, type Sale } from "../../data/d3-sales";

const MAX_ROWS = rowsParam(1_000_000);
const STEP = 100_000;
const THRESHOLD = 200_000;
const START_ROWS = Math.min(150_000, MAX_ROWS);

const baseColumns: GridColumnDef<Sale>[] = [
    numberColumn<Sale>("id", { header: "ID", size: 100 }),
    textColumn<Sale>("region", { size: 120 }),
    textColumn<Sale>("country", { size: 130 }),
    textColumn<Sale>("product", { size: 130 }),
    textColumn<Sale>("rep", { size: 160 }),
    numberColumn<Sale>("quantity", { aggregationFn: "sum", meta: { footer: "sum" } }),
    numberColumn<Sale>("price", {
        format: { style: "currency", currency: "USD" },
        aggregationFn: "mean",
        meta: { footer: "avg" },
    }),
    dateColumn<Sale>("date", { format: { dateStyle: "medium", timeZone: "UTC" } }),
];

// A sortFn of the app's own runs on row objects, so the grid stays in memory.
const byLastName = (a: GridRow<Sale>, b: GridRow<Sale>) =>
    a.original.rep.split(" ").at(-1)!.localeCompare(b.original.rep.split(" ").at(-1)!);
const customColumns = baseColumns.map((c) => (c.id === "rep" ? { ...c, sortFn: byLastName } : c));

const ENGINES: { value: ColumnarEngineMode; label: string }[] = [
    { value: "auto", label: "Auto" },
    { value: "always", label: "Columnar" },
    { value: "never", label: "Memory" },
];
const HEADER_ACTIONS = { filter: "inline" } as const;
const FEATURES = { quickFilter: true } as const;
const saleId = (s: Sale) => String(s.id);
const PAGE_SIZES = [100, 1000, 10_000];

interface Timing {
    engine: string;
    rows: number;
    sort: number;
    filter: number;
    group: number;
}

const ms = (n: number) => \`\${Math.round(n)} ms\`;
const REASONS: Record<ColumnarEngineChange["reason"], string> = {
    threshold: "Over threshold",
    always: "Forced on",
    belowThreshold: "Under threshold",
    never: "Forced off",
    blocked: "Blocked",
};
const mb = (bytes: number) => \`\${(bytes / 2 ** 20).toFixed(1)} MB\`;

/** Polls each frame until \`done\` holds; the time from \`start\` to then, or -1 after 30 s. */
const timeUntil = async (start: () => void, done: () => boolean): Promise<number> => {
    const t0 = performance.now();
    start();
    while (!done()) {
        if (performance.now() - t0 > 30_000) return -1;
        await new Promise((r) => requestAnimationFrame(r));
    }
    return performance.now() - t0;
};

export default function AutoColumnarDemo(): JSX.Element {
    const pool = useRef<Sale[]>([]);
    const [generated, setGenerated] = useState(0);
    const [rows, setRows] = useState<Sale[] | null>(null);
    const [target, setTarget] = useState(START_ROWS);
    const [mode, setMode] = useState<ColumnarEngineMode>("auto");
    const [custom, setCustom] = useState(false);
    const [grouping, setGrouping] = useState<string[]>([]);
    const [change, setChange] = useState<ColumnarEngineChange | null>(null);
    const [state, setState] = useState<ColumnarEngineState | null>(null);
    const [timings, setTimings] = useState<Timing[]>([]);
    const [measuring, setMeasuring] = useState(false);
    const apiRef = useRef<GridApi<Sale> | null>(null);

    // Rows are made once, in slices; a larger target makes only the missing ones.
    useEffect(() => {
        const abort = new AbortController();
        const have = pool.current.length;
        if (have >= target) {
            setRows(pool.current.slice(0, target));
            return;
        }
        void inSlices(
            target - have,
            50_000,
            (s, e) => fillSales(pool.current, have + s, have + e),
            (done) => setGenerated(have + done),
            abort.signal,
        ).then((done) => {
            if (done) setRows(pool.current.slice(0, target));
        });
        return () => abort.abort();
    }, [target]);

    const readState = useCallback(
        () => setState(apiRef.current?.getColumnarEngineState() ?? null),
        [],
    );
    useEffect(() => {
        const id = setInterval(readState, 500);
        return () => clearInterval(id);
    }, [readState]);

    const measure = async () => {
        const api = apiRef.current;
        const container = api?.container;
        if (!api || !container) return;
        setMeasuring(true);
        const firstRow = () =>
            container.querySelector('tbody [data-row-index="0"] [data-col-id="id"]')?.textContent;
        const settled = () => !container.hasAttribute("aria-busy");
        const table = api.table;
        table.setGrouping([]);
        table.setColumnFilters([]);
        table.setSorting([]);
        await timeUntil(
            () => {},
            () => firstRow() !== undefined && settled(),
        );
        const before = firstRow();
        const sort = await timeUntil(
            () => table.setSorting([{ id: "price", desc: true }]),
            () => settled() && firstRow() !== before,
        );
        const count = () =>
            container.closest(".tg-root")?.querySelector('[aria-label="Row count"]')?.textContent;
        const all = count();
        const filter = await timeUntil(
            () =>
                table.setColumnFilters([{ id: "region", value: { selected: new Set(["North"]) } }]),
            () => settled() && count() !== all,
        );
        table.setColumnFilters([]);
        const group = await timeUntil(
            () => setGrouping(["product"]),
            () => settled() && !!container.querySelector('[aria-label="Expand group"]'),
        );
        setGrouping([]);
        table.setSorting([]);
        const engine = api.getColumnarEngineState().active ? "Columnar" : "Memory";
        setTimings((all) => [
            { engine, rows: rows?.length ?? 0, sort, filter, group },
            ...all.slice(0, 5),
        ]);
        setMeasuring(false);
    };

    const columns = custom ? customColumns : baseColumns;
    const engine = useMemo(() => ({ mode, threshold: THRESHOLD }), [mode]);
    const blocked = change?.blockedBy.map((b) => b.message).join("; ");

    return (
        <Box>
            <ControlBar>
                <Stack sx={{ width: 260 }}>
                    <Typography id="auto-columnar-rows" variant="body2">
                        Rows: {integer.format(target)}
                    </Typography>
                    <Slider
                        aria-labelledby="auto-columnar-rows"
                        size="small"
                        min={50_000}
                        max={MAX_ROWS}
                        step={50_000}
                        marks={[{ value: THRESHOLD, label: "200,000" }]}
                        value={target}
                        onChange={(_, v) => setTarget(v as number)}
                    />
                </Stack>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={target >= MAX_ROWS}
                    onClick={() => setTarget((t) => Math.min(MAX_ROWS, t + STEP))}
                >
                    Add {integer.format(STEP)} rows
                </Button>
                <Choices label="Engine" value={mode} options={ENGINES} onChange={setMode} />
                <FormControlLabel
                    control={<Switch checked={custom} onChange={(_, on) => setCustom(on)} />}
                    label="Custom sortFn"
                />
                <Button
                    size="small"
                    variant="contained"
                    disabled={measuring || !rows}
                    onClick={() => void measure()}
                >
                    Time sort, filter, group
                </Button>
            </ControlBar>
            <Stack direction="row" useFlexGap sx={{ gap: 4, mb: 1.5, flexWrap: "wrap" }}>
                <Stack aria-label="Engine state" sx={{ minWidth: 260 }}>
                    <ValueRow label="Engine" value={change?.active ? "Columnar" : "Memory"} />
                    <ValueRow label="Reason" value={change ? REASONS[change.reason] : "-"} />
                    {blocked && <ValueRow label="Blocked by" value={blocked} />}
                    <ValueRow label="Workers" value={String(state?.workers ?? 0)} />
                    <ValueRow
                        label="Built columns"
                        value={
                            state && Object.keys(state.columns).length
                                ? \`\${Object.keys(state.columns).join(", ")} (\${mb(state.bytes)})\`
                                : "-"
                        }
                    />
                    <ValueRow
                        label="Last query"
                        value={state?.timings.last === undefined ? "-" : ms(state.timings.last)}
                    />
                </Stack>
                <Table size="small" aria-label="Timings" sx={{ width: "auto" }}>
                    <TableHead>
                        <TableRow>
                            <TableCell>Engine</TableCell>
                            <TableCell align="right">Rows</TableCell>
                            <TableCell align="right">Sort</TableCell>
                            <TableCell align="right">Filter</TableCell>
                            <TableCell align="right">Group</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {timings.map((t, i) => (
                            <TableRow key={i}>
                                <TableCell>{t.engine}</TableCell>
                                <TableCell align="right">{integer.format(t.rows)}</TableCell>
                                <TableCell align="right">{ms(t.sort)}</TableCell>
                                <TableCell align="right">{ms(t.filter)}</TableCell>
                                <TableCell align="right">{ms(t.group)}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Stack>
            {rows === null && <Progress label="Generated" done={generated} total={target} />}
            <Grid
                data={rows ?? []}
                loading={rows === null}
                columns={columns}
                getRowId={saleId}
                apiRef={apiRef}
                columnarEngine={engine}
                onColumnarEngineChange={setChange}
                grouping={grouping}
                onGroupingChange={setGrouping}
                initialPageSize={100}
                rowsPerPageOptions={PAGE_SIZES}
                headerActions={HEADER_ACTIONS}
                features={FEATURES}
                height={520}
            />
        </Box>
    );
}
`;export{e as default};