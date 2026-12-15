var e=`import {
    createIdbDataSource,
    createOpfsDataSource,
    createSqliteDataSource,
    type DataSource,
    type OpfsDataSource,
    type SqliteDataSource,
} from "../../../index";
import { PEOPLE_SCHEMA_HINT } from "../../playground/peopleDataSource";
import { PEOPLE_BASE_INTERN_HINTS, type Person } from "../../playground/peopleData";

export type SourceId = "idb" | "opfs" | "sqlite";

export const SOURCES: ReadonlyArray<{ id: SourceId; label: string }> = [
    { id: "idb", label: "IndexedDB" },
    { id: "opfs", label: "OPFS columnar" },
    { id: "sqlite", label: "SQLite" },
];

const cores = globalThis.navigator?.hardwareConcurrency ?? 4;
const getRowId = (p: Person) => String(p.id);

// Each source keeps one dataset per size, so a smaller run never reads a bigger stored one.
const create: Record<SourceId, (rows: number) => DataSource<Person>> = {
    idb: (rows) =>
        createIdbDataSource<Person>({
            rowCount: rows,
            databaseName: \`tg-compare-people-\${rows}\`,
            storeName: "people",
            version: "v1",
            getRowId,
            workerCount: Math.min(8, Math.max(1, Math.floor(cores / 2))),
            ingestBatchSize: 50_000,
            workerFactory: () =>
                new Worker(new URL("../../playground/peopleWorker.ts", import.meta.url), {
                    type: "module",
                    name: "people-lean",
                }),
            schemaHint: PEOPLE_SCHEMA_HINT,
            internHints: PEOPLE_BASE_INTERN_HINTS,
            skipThickStore: true,
        }),
    opfs: (rows) =>
        createOpfsDataSource<Person>({
            name: \`people-\${rows}\`,
            folder: "tg-compare",
            version: "v1",
            rowCount: rows,
            getRowId,
            workerFactory: () =>
                new Worker(new URL("../../playground/peopleOpfsWorker.ts", import.meta.url), {
                    type: "module",
                }),
            workerCount: Math.min(8, Math.max(2, Math.floor(cores / 2))),
            ingestBatchSize: 50_000,
            schemaHint: PEOPLE_SCHEMA_HINT,
            internHints: PEOPLE_BASE_INTERN_HINTS,
        }),
    sqlite: (rows) =>
        createSqliteDataSource<Person>({
            databaseName: \`tg-compare-people-\${rows}\`,
            storeName: "people",
            version: 1,
            rowCount: rows,
            worker: () =>
                new Worker(new URL("./compareSqliteWorker.ts", import.meta.url), {
                    type: "module",
                }),
            ingestBatchSize: 50_000,
            // The columns the grids show. At 10M each index takes about 11 s: only the timed ones.
            indexColumns:
                rows > 1_000_000
                    ? ["salary", "department", "country"]
                    : [
                          "lastName",
                          "firstName",
                          "department",
                          "country",
                          "city",
                          "age",
                          "salary",
                          "rating",
                          "hireDate",
                      ],
        }),
};

export const createSource = (id: SourceId, rows: number) => create[id](rows);

type IdbUsage = StorageEstimate & { usageDetails?: { indexedDB?: number } };

/** Bytes the source keeps in the browser; null where the browser does not say. */
export const storedBytes = async (id: SourceId, source: DataSource<Person>) => {
    if (id === "opfs") return (await (source as OpfsDataSource<Person>).stats()).bytes;
    if (id === "sqlite") {
        const [row] = await (source as SqliteDataSource<Person>).query<{ n: number }>(
            "SELECT page_count * page_size AS n FROM pragma_page_count(), pragma_page_size()",
        );
        return row?.n ?? null;
    }
    // Chromium only, and for every IndexedDB database of the site.
    const estimate = (await navigator.storage?.estimate?.()) as IdbUsage | undefined;
    return estimate?.usageDetails?.indexedDB ?? null;
};
`;export{e as default};