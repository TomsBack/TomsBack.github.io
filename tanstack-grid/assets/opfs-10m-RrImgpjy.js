var e=`import {
    Box,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
} from "@mui/material";
import { useEffect, useState, type JSX } from "react";

import { createOpfsDataSource, Grid, type OpfsCompactResult, type OpfsStats } from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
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

const AGGREGATES = { age: "avg", salary: "sum", rating: "avg" } as const;
const EDITABLE = new Set(["department", "country", "city", "age", "salary", "rating"]);
const FOOTERS: Record<string, "count" | "avg" | "sum"> = { id: "count", age: "avg", salary: "sum" };
const columns = peopleLeanColumns.map((c) => ({
    ...c,
    meta: { ...c.meta, editable: EDITABLE.has(c.id!), footer: FOOTERS[c.id!] },
}));

const createSource = () =>
    createOpfsDataSource<Person>({
        // One dataset per size: a smaller run never reads a bigger stored one.
        name: \`people-\${ROW_COUNT}\`,
        version: "v1",
        folder: "tg-demo",
        rowCount: ROW_COUNT,
        getRowId: (p) => String(p.id),
        workerFactory: () =>
            new Worker(new URL("../../playground/peopleOpfsWorker.ts", import.meta.url), {
                type: "module",
            }),
        // The first ingest runs on several workers; the files then reopen without one.
        workerCount: Math.min(8, Math.max(2, Math.floor((navigator.hardwareConcurrency ?? 4) / 2))),
        ingestBatchSize: 50_000,
        schemaHint: SCHEMA,
        internHints: PEOPLE_BASE_INTERN_HINTS,
        aggregationModel: AGGREGATES,
        // Edits wait in the journal until Compact folds them into the files.
        compaction: "manual",
        persist: true,
    });

const SIZE_UNITS = ["B", "KB", "MB", "GB"];
const formatBytes = (bytes: number) => {
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < SIZE_UNITS.length - 1) {
        value /= 1024;
        unit++;
    }
    return \`\${value.toFixed(unit === 0 ? 0 : 1)} \${SIZE_UNITS[unit]}\`;
};
const formatMs = (ms: number) =>
    ms < 1000 ? \`\${Math.round(ms)} ms\` : \`\${(ms / 1000).toFixed(2)} s\`;

const STATS_EVERY_MS = 2000;
const HEADER_ACTIONS = { filter: "inline" } as const;
const PAGE_SIZES = [50, 100, 1000];

export default function Opfs10mDemo(): JSX.Element {
    const [source] = useState(createSource);
    const [openMs, setOpenMs] = useState<number | null>(null);
    const [stats, setStats] = useState<OpfsStats | null>(null);
    const [compaction, setCompaction] = useState<OpfsCompactResult | null>(null);
    const [compacting, setCompacting] = useState(false);

    useEffect(() => () => source.dispose?.(), [source]);

    useEffect(() => {
        const started = performance.now();
        let alive = true;
        const refresh = () =>
            source
                .stats()
                .then((next) => alive && setStats(next))
                .catch(() => {});
        source
            .prepare?.()
            .then(() => {
                if (!alive) return;
                setOpenMs(performance.now() - started);
                void refresh();
            })
            .catch(() => {});
        const timer = setInterval(() => void refresh(), STATS_EVERY_MS);
        return () => {
            alive = false;
            clearInterval(timer);
        };
    }, [source]);

    const compact = async () => {
        setCompacting(true);
        try {
            setCompaction(await source.compact());
            setStats(await source.stats());
        } finally {
            setCompacting(false);
        }
    };

    return (
        <Box>
            <ControlBar>
                <ValueRow label="Open time" value={openMs === null ? "…" : formatMs(openMs)} />
                <ValueRow label="Storage" value={stats ? formatBytes(stats.bytes) : "…"} />
                <ValueRow
                    label="Manifest"
                    value={stats ? \`\${stats.version}, generation \${stats.generation}\` : "…"}
                />
                <ValueRow label="Edits waiting" value={stats ? stats.pendingEdits : "…"} />
                <Button
                    size="small"
                    variant="outlined"
                    disabled={compacting || !stats}
                    onClick={() => void compact()}
                >
                    Compact
                </Button>
                <ValueRow
                    label="Last compaction"
                    value={
                        compaction
                            ? compaction.compacted
                                ? \`\${compaction.edits} \${compaction.edits === 1 ? "edit" : "edits"}, \${formatBytes(compaction.bytes)}, \${formatMs(compaction.ms)}\`
                                : "Nothing waiting"
                            : "None"
                    }
                />
            </ControlBar>
            <Grid
                dataSource={source}
                columns={columns}
                initialColumnVisibility={defaultColumnVisibility}
                initialPageSize={50}
                rowsPerPageOptions={PAGE_SIZES}
                headerActions={HEADER_ACTIONS}
                height={480}
            />
            {stats && (
                <TableContainer sx={{ maxHeight: 220, mt: 2 }} aria-label="Files">
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                <TableCell>File</TableCell>
                                <TableCell>Column</TableCell>
                                <TableCell>Encoding</TableCell>
                                <TableCell align="right">Size</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {stats.files.map((file) => (
                                <TableRow key={\`\${file.path}@\${file.at ?? 0}\`}>
                                    <TableCell>{file.path}</TableCell>
                                    <TableCell>{file.column ?? "Row ids"}</TableCell>
                                    <TableCell>
                                        {file.part === "dict"
                                            ? "Dictionary"
                                            : (file.encoding ?? "raw")}
                                    </TableCell>
                                    <TableCell align="right">{formatBytes(file.bytes)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    );
}
`;export{e as default};