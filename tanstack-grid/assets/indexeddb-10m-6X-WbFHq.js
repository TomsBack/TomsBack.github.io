var e=`import { Box, Button, FormControlLabel, Switch } from "@mui/material";
import { useEffect, useState, useSyncExternalStore, type JSX } from "react";

import { createIdbDataSource, Grid, type DataSource, type GridPivotModel } from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { createDemoServer } from "./demoServer";
import { rowsParam } from "../../data/d3-random";
import { defaultColumnVisibility, peopleLeanColumns } from "../../playground/peopleColumns";
import { PEOPLE_BASE_INTERN_HINTS, type Person } from "../../playground/peopleData";

const ROW_COUNT = rowsParam(10_000_000);

const SCHEMA: Array<{ id: string; kind: "int32" | "float64" | "timestamp" }> = [
    { id: "id", kind: "int32" },
    { id: "age", kind: "int32" },
    { id: "rating", kind: "int32" },
    { id: "yearsOfService", kind: "int32" },
    { id: "vacationDaysUsed", kind: "int32" },
    { id: "salary", kind: "int32" },
    { id: "performanceScore", kind: "float64" },
    { id: "birthDate", kind: "timestamp" },
    { id: "hireDate", kind: "timestamp" },
    { id: "lastLogin", kind: "timestamp" },
    { id: "terminationDate", kind: "timestamp" },
];

// What group rows hold, computed in the workers; the columns' \`aggregationFn\` shows them.
const AGGREGATES = {
    age: "avg",
    salary: "sum",
    rating: "avg",
    yearsOfService: "avg",
    vacationDaysUsed: "sum",
    performanceScore: "avg",
} as const;

const GROUPINGS = [
    { value: "", label: "None" },
    { value: "department", label: "Department" },
    { value: "department,country", label: "Department, country" },
];

const VIEWS = [
    { value: "rows", label: "Rows" },
    { value: "pivot", label: "Pivot" },
];
// Salary and headcount per department and country, by hire year, from the workers' mirror.
const PIVOT: GridPivotModel = {
    rows: ["department", "country"],
    columns: ["hireDate-year"],
    values: [
        { field: "salary", aggFunc: "sum" },
        { field: "id", aggFunc: "count", displayName: "People" },
    ],
};

const cores = Math.max(1, Math.floor((globalThis.navigator?.hardwareConcurrency ?? 2) / 2));
const WORKER_COUNTS = [1, 2, 4, 8].map((n) => ({ value: n, label: String(n) }));
// \`?workers=N\` picks the first pool, so the first load can run on one worker.
const workersParam = Number(new URLSearchParams(globalThis.location?.search ?? "").get("workers"));
const defaultWorkers = WORKER_COUNTS.some((o) => o.value === workersParam)
    ? workersParam
    : WORKER_COUNTS.reduce((best, o) => (o.value <= cores ? o.value : best), 1);

const DB_PREFIX = "tg-demo-people-";
const DB_NAME = \`\${DB_PREFIX}\${ROW_COUNT}\`;
// Saves go to the workers and IndexedDB; the footer totals come from the workers too.
const EDITABLE = new Set(["department", "country", "city", "age", "salary", "rating"]);
const FOOTERS: Record<string, "count" | "avg" | "sum"> = { id: "count", age: "avg", salary: "sum" };
const columns = peopleLeanColumns.map((c) => ({
    ...c,
    meta: { ...c.meta, editable: EDITABLE.has(c.id!), footer: FOOTERS[c.id!] },
}));

/** Drops this demo's databases for other sizes, so \`?rows=N\` runs don't pile up. */
const evictOtherSizes = async () => {
    const databases = (await globalThis.indexedDB?.databases?.()) ?? [];
    for (const { name } of databases) {
        if (name?.startsWith(DB_PREFIX) && name !== DB_NAME) indexedDB.deleteDatabase(name);
    }
};

// The server the offline queue syncs to; it outlives a new worker count.
const server = createDemoServer();

const createSource = (workerCount: number) =>
    createIdbDataSource<Person>({
        rowCount: ROW_COUNT,
        // One database per size: a smaller run never reads a bigger cached one.
        databaseName: DB_NAME,
        storeName: "people",
        version: "v1",
        getRowId: (p) => String(p.id),
        workerCount,
        ingestBatchSize: 50_000,
        workerFactory: () =>
            new Worker(new URL("./peopleWorker.ts", import.meta.url), { type: "module" }),
        schemaHint: SCHEMA,
        internHints: PEOPLE_BASE_INTERN_HINTS,
        skipThickStore: true,
        aggregationModel: AGGREGATES,
        // Saves apply here at once and queue in IndexedDB until the server takes them.
        offline: { sync: server.sync },
    });

const HEADER_ACTIONS = { filter: "inline" } as const;
const PAGE_SIZES = [50, 100, 1000];

export default function IndexedDb10mDemo(): JSX.Element {
    const [workers, setWorkers] = useState(defaultWorkers);
    const [grouping, setGrouping] = useState<string[]>([]);
    const [view, setView] = useState("rows");
    const serverState = useSyncExternalStore(
        server.subscribe,
        () => \`\${server.state.online}:\${server.state.saves}\`,
    );
    const [online, saves] = serverState.split(":");
    const [built, setBuilt] = useState<{ workers: number; source: DataSource<Person> } | null>(
        null,
    );

    useEffect(() => {
        evictOtherSizes().catch(() => {});
    }, []);

    // The creator owns the source: a new worker count builds a new pool over the same database.
    useEffect(() => {
        const next = createSource(workers);
        next.prewarm?.().catch(() => {});
        // oxlint-disable-next-line react/set-state-in-effect -- the source holds workers: built and disposed with the effect
        setBuilt({ workers, source: next });
        return () => next.dispose?.();
    }, [workers]);

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Workers"
                    value={workers}
                    options={WORKER_COUNTS}
                    onChange={setWorkers}
                />
                <Choices
                    label="Group by"
                    value={grouping.join(",")}
                    options={GROUPINGS}
                    onChange={(next) => setGrouping(next ? next.split(",") : [])}
                />
                <Choices label="View" value={view} options={VIEWS} onChange={setView} />
                <FormControlLabel
                    control={
                        <Switch
                            checked={online === "false"}
                            onChange={(event) => {
                                server.setOnline(!event.target.checked);
                                if (!event.target.checked) void built?.source.offline?.syncNow();
                            }}
                        />
                    }
                    label="Go offline"
                />
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() => server.editOnServer("1", { salary: 123_456 })}
                >
                    Server edit: row 1 salary
                </Button>
                <ValueRow label="Server saves" value={saves} />
            </ControlBar>
            {built?.workers === workers && (
                <Grid
                    key={workers}
                    dataSource={built.source}
                    columns={columns}
                    initialColumnVisibility={defaultColumnVisibility}
                    initialPageSize={50}
                    rowsPerPageOptions={PAGE_SIZES}
                    headerActions={HEADER_ACTIONS}
                    grouping={grouping}
                    onGroupingChange={setGrouping}
                    pivotActive={view === "pivot"}
                    initialPivotModel={PIVOT}
                    height={560}
                />
            )}
        </Box>
    );
}
`;export{e as default};