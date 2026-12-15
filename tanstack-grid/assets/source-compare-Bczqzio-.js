var e=`import {
    Box,
    Button,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import { useEffect, useRef, useState, type JSX, type RefObject } from "react";

import {
    dateColumn,
    Grid,
    inSet,
    numberColumn,
    textColumn,
    type DataSource,
    type GridApi,
    type GridColumnDef,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { rowsParam } from "../../data/d3-random";
import type { Person } from "../../playground/peopleData";
import { createSource, SOURCES, storedBytes, type SourceId } from "./compareSources";

const DEFAULT_ROWS = rowsParam(1_000_000);
const SIZES = [...new Set([DEFAULT_ROWS, 100_000, 1_000_000, 10_000_000])]
    .sort((a, b) => a - b)
    .map((value) => ({ value, label: value >= 1e6 ? \`\${value / 1e6}M\` : \`\${value / 1e3}k\` }));

const columns: GridColumnDef<Person>[] = [
    numberColumn<Person>("id", { header: "ID", size: 100 }),
    textColumn<Person>("lastName", { header: "Last name" }),
    textColumn<Person>("firstName", { header: "First name" }),
    textColumn<Person>("department", { header: "Department" }),
    textColumn<Person>("country", { header: "Country" }),
    textColumn<Person>("city", { header: "City" }),
    numberColumn<Person>("age", { header: "Age", size: 90 }),
    numberColumn<Person>("salary", {
        header: "Salary",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
    numberColumn<Person>("rating", { header: "Rating", size: 90 }),
    dateColumn<Person>("hireDate", { header: "Hired" }),
];
const FEATURES = { pagination: false, quickFilter: true } as const;

type Step =
    | "first"
    | "all"
    | "reopenFirst"
    | "reopenAll"
    | "sort"
    | "filter"
    | "group"
    | "search"
    | "storage";
const STEPS: ReadonlyArray<{ id: Step; label: string }> = [
    { id: "first", label: "Load: first rows" },
    { id: "all", label: "Load: all rows" },
    { id: "reopenFirst", label: "Reopen: first rows" },
    { id: "reopenAll", label: "Reopen: all rows" },
    { id: "sort", label: "Sort by salary" },
    { id: "filter", label: "Filter 2 departments" },
    { id: "group", label: "Group by country" },
    { id: "search", label: "Quick search" },
    { id: "storage", label: "Storage" },
];
// A measurement that never finished, or whose grid showed a failure; \`null\` is one not run yet.
const TIMED_OUT = -1;
const FAILED = -2;
type Results = Record<SourceId, Partial<Record<Step, number | null>>>;
const emptyResults = (): Results => ({ idb: {}, opfs: {}, sqlite: {} });

const LOAD_LIMIT_MS = 30 * 60_000;
const STEP_LIMIT_MS = 60_000;

const ms = (v: number) => (v < 1000 ? \`\${Math.round(v)} ms\` : \`\${(v / 1000).toFixed(2)} s\`);
const mb = (v: number) => \`\${(v / 2 ** 20).toFixed(1)} MB\`;
const show = (step: Step, v: number | null | undefined) =>
    v === undefined
        ? ""
        : v === null
          ? "n/a"
          : v === TIMED_OUT
            ? "Timed out"
            : v === FAILED
              ? "Failed"
              : step === "storage"
                ? mb(v)
                : ms(v);

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/**
 * Polls each frame until \`done\` holds: ms since \`t0\`, TIMED_OUT past \`limit\`, FAILED once
 * \`failed\` holds, null once aborted.
 */
const until = async (
    t0: number,
    done: () => boolean,
    signal: AbortSignal,
    limit: number,
    failed: () => boolean = () => false,
) => {
    while (!done()) {
        if (signal.aborted) return null;
        if (failed()) return FAILED;
        if (performance.now() - t0 > limit) return TIMED_OUT;
        await frame();
    }
    return performance.now() - t0;
};

/** What a grid shows: its first row's id, its row count, groups, and whether rows are loading. */
const viewOf = (api: GridApi<Person> | null) => {
    const body = api?.container ?? null;
    const root = body?.closest(".tg-root") ?? body;
    const count = () =>
        Number(
            (root?.querySelector('[aria-label="Row count"]')?.textContent ?? "")
                .split(" ")[0]
                .replace(/\\D/g, "") || -1,
        );
    return {
        firstId: () =>
            body?.querySelector('tbody [data-row-index="0"] [data-col-id="id"]')?.textContent ??
            null,
        count,
        grouped: () => !!body?.querySelector('[aria-label="Expand group"]'),
        failed: () => !!root?.querySelector('[role="alert"]'),
        loading: () =>
            !!body?.querySelector(".tg-refresh-bar, .tg-loading-bar, table[data-tg-loading]"),
    };
};

type Mounted = Record<SourceId, { source: DataSource<Person>; key: number } | null>;
const noneMounted = (): Mounted => ({ idb: null, opfs: null, sqlite: null });
const seenKey = (rows: number) => \`tg-compare-loaded-\${rows}\`;

export default function SourceCompareDemo(): JSX.Element {
    const [rows, setRows] = useState(DEFAULT_ROWS);
    const [mounted, setMounted] = useState<Mounted>(noneMounted);
    const [results, setResults] = useState<Results>(emptyResults);
    const [status, setStatus] = useState("Starting");
    const [busy, setBusy] = useState(true);
    const [storedBefore, setStoredBefore] = useState(false);
    const apis = {
        idb: useRef<GridApi<Person> | null>(null),
        opfs: useRef<GridApi<Person> | null>(null),
        sqlite: useRef<GridApi<Person> | null>(null),
    };
    const live = useRef<Mounted>(noneMounted());
    const job = useRef<AbortController | null>(null);
    const keys = useRef(0);
    const loaded = useRef<Record<SourceId, boolean>>({ idb: false, opfs: false, sqlite: false });

    const record = (id: SourceId, step: Step, value: number | null) =>
        setResults((r) => ({ ...r, [id]: { ...r[id], [step]: value } }));

    /** Builds a source and its grid; resolves with the times to its first rows and all rows. */
    const open = async (id: SourceId, size: number, signal: AbortSignal) => {
        live.current[id]?.source.dispose?.();
        live.current[id] = null;
        setMounted((m) => ({ ...m, [id]: null }));
        await frame();
        const t0 = performance.now();
        const entry = { source: createSource(id, size), key: ++keys.current };
        live.current[id] = entry;
        setMounted((m) => ({ ...m, [id]: entry }));
        const view = () => viewOf(apis[id].current);
        const failed = () => view().failed();
        const first = await until(
            t0,
            () => view().firstId() !== null,
            signal,
            LOAD_LIMIT_MS,
            failed,
        );
        const all =
            first === FAILED
                ? FAILED
                : await until(
                      t0,
                      () => view().count() === size && !view().loading(),
                      signal,
                      LOAD_LIMIT_MS,
                      failed,
                  );
        return { first, all };
    };

    /** Sort, filter, group and search one grid, each from the plain view and back to it. */
    const time = async (id: SourceId, size: number, signal: AbortSignal) => {
        const api = apis[id].current;
        if (!api) return;
        const view = viewOf(api);
        const table = api.table;
        const top = view.firstId();
        const step = async (
            step: Step,
            apply: () => void,
            done: () => boolean,
            undo: () => void,
        ) => {
            const t0 = performance.now();
            apply();
            const took = await until(t0, () => !view.loading() && done(), signal, STEP_LIMIT_MS);
            if (took === null) return;
            record(id, step, took);
            undo();
            await until(
                performance.now(),
                () =>
                    !view.loading() &&
                    !view.grouped() &&
                    view.count() === size &&
                    view.firstId() === top,
                signal,
                STEP_LIMIT_MS,
            );
        };
        const narrowed = () => view.count() > 0 && view.count() < size;
        await step(
            "sort",
            () => table.setSorting([{ id: "salary", desc: true }]),
            () => view.firstId() !== null && view.firstId() !== top,
            () => table.setSorting([]),
        );
        await step(
            "filter",
            () =>
                table.setColumnFilters([
                    { id: "department", value: inSet(["Engineering", "Sales"]) },
                ]),
            narrowed,
            () => table.setColumnFilters([]),
        );
        await step(
            "group",
            () => table.setGrouping(["country"]),
            view.grouped,
            () => table.setGrouping([]),
        );
        await step(
            "search",
            () => table.setGlobalFilter("smith"),
            narrowed,
            () => table.setGlobalFilter(""),
        );
    };

    const measureStorage = async () => {
        for (const { id } of SOURCES) {
            const entry = live.current[id];
            if (entry) record(id, "storage", await storedBytes(id, entry.source).catch(() => null));
        }
    };

    const run = async (work: (signal: AbortSignal) => Promise<void>) => {
        job.current?.abort();
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        try {
            await work(controller.signal);
        } finally {
            if (job.current === controller) {
                setBusy(false);
                setStatus(controller.signal.aborted ? "Stopped" : "Done");
            }
        }
    };

    // One source at a time, so no source shares the machine while it is timed.
    const loadAll = (size: number) =>
        run(async (signal) => {
            setResults(emptyResults());
            setStoredBefore(localStorage.getItem(seenKey(size)) !== null);
            for (const { id, label } of SOURCES) {
                if (signal.aborted) return;
                setStatus(\`Loading \${label}\`);
                const { first, all } = await open(id, size, signal);
                record(id, "first", first);
                record(id, "all", all);
                loaded.current[id] = typeof all === "number" && all >= 0;
            }
            for (const { id, label } of SOURCES) {
                if (signal.aborted) return;
                setStatus(\`Timing \${label}\`);
                // A source that never finished loading would only time out again.
                if (loaded.current[id]) await time(id, size, signal);
            }
            await measureStorage();
            localStorage.setItem(seenKey(size), "1");
        });

    const reopenAll = () =>
        run(async (signal) => {
            for (const { id, label } of SOURCES) {
                if (signal.aborted) return;
                setStatus(\`Reopening \${label}\`);
                const { first, all } = await open(id, rows, signal);
                record(id, "reopenFirst", first);
                record(id, "reopenAll", all);
                loaded.current[id] = typeof all === "number" && all >= 0;
            }
        });

    const timeAll = () =>
        run(async (signal) => {
            for (const { id, label } of SOURCES) {
                if (signal.aborted) return;
                setStatus(\`Timing \${label}\`);
                if (loaded.current[id]) await time(id, rows, signal);
            }
            await measureStorage();
        });

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- the sources hold workers: built and disposed with the effect
        void loadAll(rows);
        return () => {
            job.current?.abort();
            for (const { id } of SOURCES) live.current[id]?.source.dispose?.();
            live.current = noneMounted();
            setMounted(noneMounted());
        };
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- once per size; loadAll reads refs
    }, [rows]);

    const fastest = (step: Step) => {
        // IndexedDB's size is the whole site's: not comparable.
        if (step === "storage") return null;
        const values = SOURCES.map(({ id }) => results[id][step]).filter(
            (v): v is number => typeof v === "number" && v >= 0,
        );
        return values.length === SOURCES.length ? Math.min(...values) : null;
    };

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Rows"
                    value={rows}
                    options={SIZES}
                    onChange={setRows}
                    disabled={busy}
                />
                <ValueRow label="Status" value={status} />
                <ValueRow label="Stored before" value={storedBefore ? "Yes" : "No"} />
                <Button
                    size="small"
                    variant="outlined"
                    disabled={busy}
                    onClick={() => void reopenAll()}
                >
                    Reopen
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={busy}
                    onClick={() => void timeAll()}
                >
                    Time again
                </Button>
            </ControlBar>
            <Table size="small" aria-label="Timings" sx={{ width: "auto", mb: 2 }}>
                <TableHead>
                    <TableRow>
                        <TableCell>Step</TableCell>
                        {SOURCES.map(({ id, label }) => (
                            <TableCell key={id} align="right">
                                {label}
                            </TableCell>
                        ))}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {STEPS.map(({ id: step, label }) => {
                        const best = fastest(step);
                        return (
                            <TableRow key={step}>
                                <TableCell component="th" scope="row">
                                    {label}
                                </TableCell>
                                {SOURCES.map(({ id }) => {
                                    const value = results[id][step];
                                    return (
                                        <TableCell
                                            key={id}
                                            align="right"
                                            data-source={id}
                                            data-step={step}
                                            sx={{ fontWeight: value === best ? 600 : undefined }}
                                        >
                                            {show(step, value)}
                                            {id === "idb" &&
                                            step === "storage" &&
                                            value !== undefined
                                                ? " (whole site, Chromium only)"
                                                : ""}
                                        </TableCell>
                                    );
                                })}
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
            <Stack direction="row" useFlexGap sx={{ gap: 2, flexWrap: "wrap" }}>
                {SOURCES.map(({ id, label }) => (
                    <SourceGrid key={id} label={label} entry={mounted[id]} apiRef={apis[id]} />
                ))}
            </Stack>
        </Box>
    );
}

function SourceGrid({
    label,
    entry,
    apiRef,
}: {
    label: string;
    entry: Mounted[SourceId];
    apiRef: RefObject<GridApi<Person> | null>;
}): JSX.Element {
    return (
        <Box sx={{ flex: "1 1 360px", minWidth: 0 }}>
            <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
                {label}
            </Typography>
            {entry ? (
                <Grid
                    key={entry.key}
                    dataSource={entry.source}
                    columns={columns}
                    features={FEATURES}
                    apiRef={apiRef}
                    height={360}
                />
            ) : (
                <Typography variant="body2" sx={{ color: "text.secondary", height: 360 }}>
                    Waiting
                </Typography>
            )}
        </Box>
    );
}
`;export{e as default};