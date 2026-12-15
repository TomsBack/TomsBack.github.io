var e=`import {
    Alert,
    Box,
    Button,
    List,
    ListItem,
    ListItemText,
    Paper,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import { useCallback, useEffect, useState, useSyncExternalStore, type JSX } from "react";

import {
    booleanColumn,
    createSqliteDataSource,
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type DataSourcePreparing,
    type GridColumnDef,
    type SqliteColumnInfo,
    type SqliteDataSource,
    type SqliteIndexInfo,
    type SqliteIndexSuggestion,
    type SqliteQueryInfo,
} from "../../../index";
import { ControlBar, Progress, ValueRow } from "../../shell/controls";
import { rowsParam, seededRandom } from "../../data/d3-random";

type Row = Record<string, unknown>;

const ROW_COUNT = rowsParam(1_000_000);
const BATCH = 50_000;
const DEFAULT_SQL = "SELECT * FROM trades";
const SECTORS = ["Energy", "Finance", "Health", "Industrials", "Materials", "Retail", "Tech"];
const EXCHANGES = ["NYSE", "NASDAQ", "LSE", "TSE", "XETRA"];
const START = Date.UTC(2020, 0, 1);
const DAY = 86_400_000;

// Each batch has its own seed: the same rows on every load, in any order of batches.
const loadBatch = (start: number, end: number): Row[] => {
    const random = seededRandom(start + 1);
    const rows: Row[] = new Array(end - start);
    for (let i = start; i < end; i++) {
        const s = Math.floor(random() * 2000);
        rows[i - start] = {
            id: i + 1,
            symbol: \`T\${s.toString(36).toUpperCase().padStart(3, "0")}\`,
            sector: SECTORS[s % SECTORS.length],
            exchange: EXCHANGES[Math.floor(random() * EXCHANGES.length)],
            price: Math.round((1 + random() * 999) * 100) / 100,
            volume: 100 + Math.floor(random() * 99_900),
            tradeDate: new Date(START + Math.floor(random() * 1500) * DAY),
            settled: random() < 0.9,
        };
    }
    return rows;
};

const KNOWN: Record<string, GridColumnDef<Row>> = {
    id: numberColumn<Row>("id", { header: "ID", size: 110 }),
    price: numberColumn<Row>("price", { format: { style: "currency", currency: "USD" } }),
    tradeDate: dateColumn<Row>("tradeDate", { format: { dateStyle: "medium", timeZone: "UTC" } }),
};

// A grid column per column of the base: the user's SELECT decides which there are.
const columnsOf = (infos: readonly SqliteColumnInfo[]): GridColumnDef<Row>[] =>
    infos.map((c) =>
        c.type === "number"
            ? (KNOWN[c.id] ?? numberColumn<Row>(c.id))
            : c.type === "date"
              ? (KNOWN[c.id] ?? dateColumn<Row>(c.id))
              : c.type === "boolean"
                ? booleanColumn<Row>(c.id, { size: 120 })
                : textColumn<Row>(c.id),
    );

/** The last queries the source ran, outside React so a query never re-renders the grid. */
const queryLog = (() => {
    let entries: readonly SqliteQueryInfo[] = [];
    const listeners = new Set<() => void>();
    return {
        push(info: SqliteQueryInfo) {
            entries = [info, ...entries.slice(0, 5)];
            for (const l of listeners) l();
        },
        clear() {
            entries = [];
            for (const l of listeners) l();
        },
        get: () => entries,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
})();

const ms = (n: number) => \`\${n < 10 ? n.toFixed(1) : Math.round(n)} ms\`;
const FEATURES = { quickFilter: true } as const;
const HEADER_ACTIONS = { filter: "inline" } as const;

function QueryTimes(): JSX.Element {
    const entries = useSyncExternalStore(queryLog.subscribe, queryLog.get);
    return (
        <Paper variant="outlined" sx={{ p: 1.5, flex: "1 1 320px", minWidth: 0 }}>
            <Typography variant="subtitle2">Queries</Typography>
            <List dense aria-label="Queries">
                {entries.map((q, i) => (
                    <ListItem key={i} disableGutters>
                        <ListItemText
                            primary={\`\${q.kind}: \${ms(q.ms)}, \${q.rows.toLocaleString("en-US")} rows\`}
                            secondary={q.sql}
                            slotProps={{ secondary: { noWrap: true, title: q.sql } }}
                        />
                    </ListItem>
                ))}
            </List>
        </Paper>
    );
}

function Indexes({ source }: { source: SqliteDataSource<Row> }): JSX.Element {
    const [indexes, setIndexes] = useState<SqliteIndexInfo[]>([]);
    const [suggestions, setSuggestions] = useState<SqliteIndexSuggestion[] | null>(null);
    const [busy, setBusy] = useState(false);
    const refresh = useCallback(() => void source.getIndexes().then(setIndexes), [source]);
    useEffect(refresh, [refresh]);
    const run = (job: () => Promise<unknown>) => {
        setBusy(true);
        void job().finally(() => setBusy(false));
    };
    return (
        <Paper variant="outlined" sx={{ p: 1.5, flex: "1 1 320px", minWidth: 0 }}>
            <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
                <Typography variant="subtitle2" sx={{ flex: 1 }}>
                    Indexes
                </Typography>
                <Button
                    size="small"
                    disabled={busy}
                    onClick={() =>
                        run(() =>
                            source.getIndexSuggestions({ measure: true }).then(setSuggestions),
                        )
                    }
                >
                    Suggest
                </Button>
            </Stack>
            <List dense aria-label="Indexes">
                {indexes.map((index) => (
                    <ListItem
                        key={index.name}
                        disableGutters
                        secondaryAction={
                            <Button
                                size="small"
                                disabled={busy}
                                onClick={() =>
                                    run(() => source.dropIndex(index.name).then(refresh))
                                }
                            >
                                Drop
                            </Button>
                        }
                    >
                        <ListItemText
                            primary={index.sql}
                            slotProps={{ primary: { noWrap: true } }}
                        />
                    </ListItem>
                ))}
                {indexes.length === 0 && (
                    <ListItem disableGutters>
                        <ListItemText secondary="None" />
                    </ListItem>
                )}
            </List>
            {suggestions && (
                <List dense aria-label="Suggestions">
                    {suggestions.map((s) => (
                        <ListItem
                            key={s.sql}
                            disableGutters
                            secondaryAction={
                                <Button
                                    size="small"
                                    disabled={busy}
                                    onClick={() =>
                                        run(async () => {
                                            await source.createIndex(s.columns);
                                            setSuggestions((list) =>
                                                list ? list.filter((x) => x !== s) : list,
                                            );
                                            refresh();
                                        })
                                    }
                                >
                                    Create
                                </Button>
                            }
                        >
                            <ListItemText
                                primary={s.columns.join(", ")}
                                secondary={
                                    s.savedMs === undefined
                                        ? \`Now \${ms(s.queryMs)}\`
                                        : \`Now \${ms(s.queryMs)} · Indexed \${ms(s.indexedMs!)} · Build \${ms(s.buildMs ?? 0)}\`
                                }
                            />
                        </ListItem>
                    ))}
                    {suggestions.length === 0 && (
                        <ListItem disableGutters>
                            <ListItemText secondary="No suggestions" />
                        </ListItem>
                    )}
                </List>
            )}
        </Paper>
    );
}

interface Built {
    source: SqliteDataSource<Row>;
    columns: GridColumnDef<Row>[] | null;
    error: string | null;
}

export default function SqliteDemo(): JSX.Element {
    const [draft, setDraft] = useState(DEFAULT_SQL);
    const [sql, setSql] = useState(DEFAULT_SQL);
    const [progress, setProgress] = useState<DataSourcePreparing | null>(null);
    const [built, setBuilt] = useState<Built | null>(null);

    // The creator owns the source: a new base query builds a new one on the same database.
    useEffect(() => {
        queryLog.clear();
        const source = createSqliteDataSource<Row>({
            databaseName: \`demo-trades-\${ROW_COUNT}\`,
            storeName: "trades",
            loadBatch,
            rowCount: ROW_COUNT,
            ingestBatchSize: BATCH,
            version: 1,
            query: sql === DEFAULT_SQL ? undefined : sql,
            onProgress: setProgress,
            onQuery: queryLog.push,
        });
        let live = true;
        // oxlint-disable-next-line react/set-state-in-effect -- the source holds a worker: built and disposed with the effect
        setBuilt({ source, columns: null, error: null });
        source.prepare!().then(
            () =>
                live &&
                setBuilt({ source, columns: columnsOf(source.columns() ?? []), error: null }),
            (e: unknown) =>
                live &&
                setBuilt({
                    source,
                    columns: null,
                    error: e instanceof Error ? e.message : String(e),
                }),
        );
        return () => {
            live = false;
            source.dispose?.();
        };
    }, [sql]);

    const storage = built?.columns ? built.source.storage() : null;
    return (
        <Box>
            <ControlBar>
                <TextField
                    label="Base query"
                    size="small"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") setSql(draft.trim() || DEFAULT_SQL);
                    }}
                    sx={{ flex: "1 1 360px", fontFamily: "monospace" }}
                    slotProps={{ htmlInput: { spellCheck: false } }}
                />
                <Button variant="contained" onClick={() => setSql(draft.trim() || DEFAULT_SQL)}>
                    Run
                </Button>
                {storage && (
                    <ValueRow label="Storage" value={storage === "memory" ? "Memory" : "OPFS"} />
                )}
            </ControlBar>
            {built?.error && <Alert severity="error">Query failed: {built.error}</Alert>}
            {!built?.columns && !built?.error && progress?.phase === "ingesting" && (
                <Progress
                    label="Stored"
                    done={progress.processed ?? 0}
                    total={progress.total ?? ROW_COUNT}
                />
            )}
            {built?.columns && (
                <>
                    <Grid
                        key={sql}
                        dataSource={built.source}
                        columns={built.columns}
                        features={FEATURES}
                        headerActions={HEADER_ACTIONS}
                        initialPageSize={100}
                        height={480}
                    />
                    <Stack direction="row" useFlexGap sx={{ mt: 2, gap: 2, flexWrap: "wrap" }}>
                        <QueryTimes />
                        <Indexes source={built.source} />
                    </Stack>
                </>
            )}
        </Box>
    );
}
`;export{e as default};