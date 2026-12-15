var e=`import DownloadIcon from "@mui/icons-material/Download";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SearchIcon from "@mui/icons-material/Search";
import SouthIcon from "@mui/icons-material/South";
import {
    Alert,
    Box,
    Button,
    Chip,
    FormControlLabel,
    InputAdornment,
    Menu,
    MenuItem,
    Paper,
    Snackbar,
    Stack,
    Switch,
    TextField,
    ToggleButton,
    Tooltip,
    Typography,
} from "@mui/material";
import { alpha, createTheme, ThemeProvider, useTheme, type Theme } from "@mui/material/styles";
import {
    createContext,
    use,
    useCallback,
    useDeferredValue,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type JSX,
} from "react";

import {
    between,
    FilterType,
    Grid,
    inSet,
    matchRules,
    useGridApiRef,
    type GridFooterProps,
    type GridGetContextMenuItems,
    type GridNoResultsOverlayProps,
    type GridRow,
    type GridScrollEdges,
    type GridState,
} from "../../../index";
import { integer, rowsParam } from "../../data/d3-random";
import { Choices, Progress } from "../../shell/controls";
import { ShortcutHelp, useAppKeys, type Shortcut } from "../../shell/shortcutHelp";
import { LineDetail } from "./lineDetail";
import { columns, HighlightContext, highlightPattern, TraceContext } from "./logColumns";
import { buildMessages, LEVELS, type LogLine, MINUTE, MINUTES, tailLine } from "./logData";
import { loadMemoryStore, loadSavedStore, type LogStore, type Store } from "./logSource";
import { TimeBar, type MinuteRange } from "./timeBar";

const scrollToEnd = (el: HTMLElement) => {
    el.scrollTop = el.scrollHeight;
};

const LINES = rowsParam(10_000_000);
const TAIL_PER_SECOND = 500;
const TAIL_TICK_MS = 200;
const ROW_HEIGHT = 30;

const STORES = [
    { value: "memory", label: "Memory" },
    { value: "saved", label: "IndexedDB" },
] as const;

const SHORTCUTS: Shortcut[] = [
    { keys: "/", action: "Search" },
    { keys: "R", action: "Regex search" },
    { keys: "1 to 4", action: "Error, warn, info, debug" },
    { keys: "F", action: "Follow" },
    { keys: "L", action: "Live tail" },
    { keys: "X", action: "Clear filters" },
    { keys: "E", action: "Export CSV" },
    { keys: "Shift+F10", action: "Line menu" },
    { keys: "Ctrl+K", action: "Commands" },
    { keys: "?", action: "Shortcuts" },
];

const LEVEL_LABELS: Record<(typeof LEVELS)[number], string> = {
    error: "Error",
    warn: "Warn",
    info: "Info",
    debug: "Debug",
};

const FEATURES = {
    toolbar: false,
    pagination: false,
    quickFilter: true,
    selectionColumn: false,
    grouping: false,
    groupingZone: false,
    commandPalette: true,
} as const;
const HEADER_ACTIONS = { filter: "inline" } as const;
const GRID_HEIGHT = "max(380px, calc(100vh - 640px))";
const PANE_HEIGHT = 230;
const SELECTION = { multiple: false } as const;

const appTheme = (outer: Theme) =>
    createTheme(outer, {
        palette: {
            primary: { main: outer.palette.mode === "dark" ? "#4fd1c5" : "#00796b" },
            ...(outer.palette.mode === "dark" && {
                background: { default: "#0d1117", paper: "#111820" },
            }),
        },
        shape: { borderRadius: 6 },
        components: {
            TanstackGrid: {
                defaultProps: { density: "compact", rowHeight: ROW_HEIGHT },
                styleOverrides: {
                    cell: {
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                        fontSize: 12.5,
                    },
                },
            },
        },
    });

const levelFilterOf = (filters: GridState["columnFilters"]): Set<string> => {
    const value = filters.find((f) => f.id === "level")?.value as
        | { selected?: Set<string> }
        | undefined;
    return value?.selected ?? new Set();
};

const traceFilterOf = (filters: GridState["columnFilters"]): number | null => {
    const value = filters.find((f) => f.id === "trace")?.value as
        | { selected?: Set<string> }
        | undefined;
    const first = value?.selected?.values().next().value;
    return first === undefined ? null : Number(first);
};

const rangeOf = (filters: GridState["columnFilters"], base: number): MinuteRange | null => {
    const value = filters.find((f) => f.id === "time")?.value as
        | { rules?: { children: Array<{ value: unknown }> } }
        | undefined;
    const pair = value?.rules?.children[0]?.value;
    if (!Array.isArray(pair)) return null;
    return [Math.round((pair[0] - base) / MINUTE), Math.round((pair[1] + 1 - base) / MINUTE)];
};

const withFilter = (
    filters: GridState["columnFilters"],
    id: string,
    value: unknown | null,
): GridState["columnFilters"] => {
    const rest = filters.filter((f) => f.id !== id);
    return value === null ? rest : [...rest, { id, value }];
};

/** Shown when a search or filter leaves no lines. */
function NoLines({ onClear }: GridNoResultsOverlayProps): JSX.Element {
    return (
        <Stack sx={{ alignItems: "center", gap: 1 }}>
            <Typography>No matching lines</Typography>
            <Button size="small" variant="outlined" onClick={onClear}>
                Clear filters
            </Button>
        </Stack>
    );
}

interface FooterInfo {
    held: number;
    live: boolean;
    store: Store;
}

const FooterContext = createContext<FooterInfo>({ held: 0, live: false, store: "memory" });

/** Lines matching, lines held and the tail, under the rows. */
function LogFooter({ count, loading }: GridFooterProps<LogLine>): JSX.Element {
    const info = use(FooterContext);
    return (
        <Stack
            direction="row"
            className="tg-footer"
            sx={{ gap: 3, px: 1.5, py: 0.75, borderTop: 1, borderColor: "divider" }}
        >
            <Typography variant="body2" component="span">
                <Typography component="span" variant="body2" color="text.secondary">
                    Matching{" "}
                </Typography>
                <output aria-label="Matching lines">
                    {loading || count < 0 ? "…" : integer.format(count)}
                </output>
            </Typography>
            <Typography variant="body2" component="span">
                <Typography component="span" variant="body2" color="text.secondary">
                    Held{" "}
                </Typography>
                <output aria-label="Lines held">{integer.format(info.held)}</output>
            </Typography>
            <Typography variant="body2" component="span" color="text.secondary">
                {info.store === "saved" ? "IndexedDB · " : ""}
                {info.live ? \`Tail \${TAIL_PER_SECOND}/s\` : "Tail paused"}
            </Typography>
        </Stack>
    );
}

const SLOTS = { noResultsOverlay: NoLines, footer: LogFooter };

export default function LogExplorerDemo(): JSX.Element {
    return (
        <ThemeProvider theme={appTheme}>
            <LogExplorer />
        </ThemeProvider>
    );
}

function LogExplorer(): JSX.Element {
    const theme = useTheme();
    const api = useGridApiRef<LogLine>();
    const [storeKind, setStoreKind] = useState<Store>("memory");
    const [store, setStore] = useState<LogStore | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [generated, setGenerated] = useState(0);
    const [attempt, setAttempt] = useState(0);

    const [query, setQuery] = useState("");
    const [regex, setRegex] = useState(false);
    const search = useDeferredValue(query.trim());
    const [columnFilters, setColumnFilters] = useState<GridState["columnFilters"]>([]);
    const [sorting, setSorting] = useState<GridState["sorting"]>([]);
    const [selected, setSelected] = useState<LogLine | null>(null);
    const [live, setLive] = useState(true);
    const [follow, setFollow] = useState(true);
    const [newLines, setNewLines] = useState(0);
    const [held, setHeld] = useState(LINES);
    const [histogramVersion, setHistogramVersion] = useState(0);
    const [tailMinutes, setTailMinutes] = useState(MINUTES);
    const [target, setTarget] = useState<number | null>(null);
    const [helpOpen, setHelpOpen] = useState(false);
    const [exportAnchor, setExportAnchor] = useState<HTMLElement | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const searchField = useRef<HTMLInputElement>(null);

    // The creator owns the source: a store switch builds the other one and disposes this one.
    useEffect(() => {
        const abort = new AbortController();
        const load = storeKind === "memory" ? loadMemoryStore : loadSavedStore;
        let built: LogStore | null = null;
        load(LINES, setGenerated, abort.signal).then(
            (next) => {
                built = next;
                setHeld(next.lines);
                setStore(next);
            },
            (err: unknown) => {
                if (!abort.signal.aborted) setLoadError(String((err as Error)?.message ?? err));
            },
        );
        return () => {
            abort.abort();
            built?.source.dispose?.();
        };
    }, [storeKind, attempt]);

    const tailing = !!store && live;
    const nextLine = useRef(0);
    const lineStore = useRef<LogStore | null>(null);
    const followRef = useRef(follow);
    const shownStore = useRef(store);
    useLayoutEffect(() => {
        followRef.current = follow;
        shownStore.current = store;
    }, [follow, store]);
    const messages = useMemo(() => buildMessages(), []);

    // The live tail: 500 lines a second, stamped with the time they arrive.
    useEffect(() => {
        if (!store || !live) return;
        const perTick = (TAIL_PER_SECOND * TAIL_TICK_MS) / 1000;
        // Ticks during a slow append wait and go out together with the next one.
        let waiting: LogLine[] = [];
        let busy = false;
        const send = () => {
            if (busy || waiting.length === 0) return;
            const lines = waiting;
            waiting = [];
            busy = true;
            void store.append(lines).then(
                (count) => {
                    busy = false;
                    // An append still in flight at a pause lands: count it unless the store changed.
                    if (shownStore.current === store) {
                        setHeld(count);
                        setHistogramVersion((v) => v + 1);
                        if (!followRef.current) setNewLines((n) => n + lines.length);
                    }
                    send();
                },
                // A failed save goes out again with the next tick instead of stopping the tail.
                () => {
                    busy = false;
                    waiting = [...lines, ...waiting];
                },
            );
        };
        const tick = () => {
            const now = Date.now();
            const lines: LogLine[] = [];
            for (let k = 0; k < perTick; k++) {
                const id = nextLine.current++;
                lines.push(
                    tailLine(messages, id, now - TAIL_TICK_MS + (k * TAIL_TICK_MS) / perTick),
                );
            }
            const minute = Math.floor((now - store.base) / MINUTE);
            if (minute < MINUTES * 2) {
                for (const line of lines) {
                    store.histogram[minute * LEVELS.length + LEVELS.indexOf(line.level)]++;
                }
            }
            setTailMinutes(minute + 1);
            waiting.push(...lines);
            send();
        };
        // Line ids go on from this store's last line; a pause keeps them.
        if (lineStore.current !== store) {
            lineStore.current = store;
            nextLine.current = store.firstTailId;
        }
        const timer = setInterval(tick, TAIL_TICK_MS);
        return () => {
            clearInterval(timer);
            // Lines stamped before the pause still go in: their ids and minutes are taken.
            send();
        };
    }, [store, live, messages]);

    // Follow turned on: go to the last line; the grid's scrollAnchor keeps it there.
    useLayoutEffect(() => {
        const el = api.current?.container;
        if (follow && el) scrollToEnd(el);
    }, [api, follow, store]);

    const startFollowing = useCallback(() => {
        setTarget(null);
        setFollow(true);
        setNewLines(0);
    }, []);

    // A scroll up leaves Follow; a scroll back to the last line takes it up again, unless the view
    // shows a line's surroundings or a sorted order.
    const canFollow = target === null && sorting.length === 0;
    const canFollowRef = useRef(canFollow);
    useLayoutEffect(() => {
        canFollowRef.current = canFollow;
    }, [canFollow]);
    const onScrollEdgeChange = useCallback(({ atBottom }: GridScrollEdges) => {
        if (!atBottom) setFollow(false);
        else if (!followRef.current && canFollowRef.current) {
            setFollow(true);
            setNewLines(0);
        }
    }, []);

    const base = store?.base ?? 0;
    const levels = useMemo(() => levelFilterOf(columnFilters), [columnFilters]);
    const range = useMemo(() => rangeOf(columnFilters, base), [columnFilters, base]);
    const trace = useMemo(() => traceFilterOf(columnFilters), [columnFilters]);

    const minutes = store ? Math.min(MINUTES * 2, Math.max(MINUTES, tailMinutes)) : MINUTES;
    // A new array identity per tail tick, so the bar redraws.
    const histogram = useMemo(
        () => (store ? store.histogram.subarray(0, minutes * LEVELS.length) : new Int32Array(0)),
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- the version marks tail counts
        [store, minutes, histogramVersion],
    );
    const levelCounts = useMemo(() => {
        const counts = [0, 0, 0, 0];
        const [from, to] = range ?? [0, minutes];
        for (let m = from; m < to; m++)
            for (let l = 0; l < 4; l++) counts[l] += histogram[m * 4 + l] ?? 0;
        return counts;
    }, [histogram, range, minutes]);

    const setRange = useCallback(
        (next: MinuteRange | null) => {
            setFollow(next === null);
            setColumnFilters((f) =>
                withFilter(
                    f,
                    "time",
                    next
                        ? matchRules(
                              between(
                                  "time",
                                  base + next[0] * MINUTE,
                                  base + next[1] * MINUTE - 1,
                                  FilterType.Number,
                              ),
                          )
                        : null,
                ),
            );
        },
        [base],
    );
    const toggleLevel = useCallback((level: string) => {
        setColumnFilters((f) => {
            const next = new Set(levelFilterOf(f));
            if (next.has(level)) next.delete(level);
            else next.add(level);
            return withFilter(f, "level", next.size ? inSet(next) : null);
        });
    }, []);
    const filterTrace = useCallback((t: number | null) => {
        setFollow(false);
        setColumnFilters((f) => withFilter(f, "trace", t === null ? null : inSet([t])));
    }, []);
    const clearAll = useCallback(() => {
        setQuery("");
        setColumnFilters([]);
        setSorting([]);
        setTarget(null);
    }, []);

    // Surrounding lines: every filter off, time order, then the line in the middle of the view.
    const showAround = useCallback((line: LogLine) => {
        setFollow(false);
        setQuery("");
        setColumnFilters([]);
        setSorting([]);
        setTarget(line.id);
    }, []);
    // With every filter off in time order, a line's id is its place in the answer.
    useEffect(() => {
        if (target === null || search || columnFilters.length || sorting.length) return;
        void api.current?.scrollToRow(String(target), { rowIndex: target, align: "center" });
    }, [api, target, search, columnFilters, sorting]);

    const rowClassName = useCallback(
        (row: GridRow<LogLine>) => (row.original.id === target ? "log-target" : ""),
        [target],
    );

    const exportLines = useCallback(
        (format: "csv" | "xlsx") => {
            setExportAnchor(null);
            const grid = api.current;
            if (!grid) return;
            setToast("Exporting");
            grid.exportRows(format, { fileName: "logs" }).then(
                (rows) => setToast(\`Exported \${integer.format(rows)} lines\`),
                (err: unknown) =>
                    setToast(\`Export failed: \${String((err as Error)?.message ?? err)}\`),
            );
        },
        [api],
    );

    const getContextMenuItems = useCallback<GridGetContextMenuItems<LogLine>>(
        ({ row }, defaults) =>
            row.original
                ? [
                      {
                          id: "around",
                          label: "Surrounding lines",
                          onClick: () => showAround(row.original),
                      },
                      {
                          id: "trace",
                          label: "This trace only",
                          onClick: () => filterTrace(row.original.trace),
                      },
                      {
                          id: "details",
                          label: "Details",
                          onClick: () => setSelected(row.original),
                      },
                      "divider",
                      ...defaults,
                  ]
                : defaults,
        [showAround, filterTrace],
    );

    const rowSelection = useMemo<GridState["rowSelection"]>(
        () => (selected ? { [String(selected.id)]: true as const } : {}),
        [selected],
    );
    const onRowSelectionChange = useCallback(
        (next: GridState["rowSelection"]) => {
            const id = Object.keys(next).find((k) => next[k]);
            const row =
                id === undefined ? undefined : api.current?.table.getRowModel().rowsById[id];
            setSelected(row?.original ?? null);
        },
        [api],
    );

    useAppKeys((key) => {
        switch (key) {
            case "/":
                searchField.current?.focus();
                return true;
            case "r":
            case "R":
                setRegex((r) => !r);
                return true;
            case "1":
            case "2":
            case "3":
            case "4":
                toggleLevel(LEVELS[Number(key) - 1]);
                return true;
            case "f":
            case "F":
                if (follow) setFollow(false);
                else startFollowing();
                return true;
            case "l":
            case "L":
                if (store) setLive((v) => !v);
                return true;
            case "x":
            case "X":
                clearAll();
                return true;
            case "e":
            case "E":
                exportLines("csv");
                return true;
            case "?":
                setHelpOpen((o) => !o);
                return true;
            default:
                return false;
        }
    });

    const pattern = useMemo(() => highlightPattern(search, regex), [search, regex]);
    const invalidRegex = regex && search !== "" && pattern === null;
    const footerInfo = useMemo(
        () => ({ held, live: tailing, store: storeKind }),
        [held, tailing, storeKind],
    );

    const colors = useMemo(
        () => ({
            "& .log-level": { fontWeight: 600 },
            "& .log-level-error": { color: theme.palette.error.main },
            "& .log-level-warn": { color: theme.palette.warning.main },
            "& .log-level-info": { color: theme.palette.info.main },
            "& .log-level-debug": { color: theme.palette.text.disabled },
            "& .log-hit": {
                backgroundColor: alpha(theme.palette.warning.main, 0.35),
                color: "inherit",
                borderRadius: "2px",
            },
            "& .log-trace": {
                font: "inherit",
                color: theme.palette.primary.main,
                background: "none",
                border: 0,
                padding: 0,
                cursor: "pointer",
                textDecoration: "underline dotted",
            },
            "& .log-trace:hover": { textDecoration: "underline" },
            "& tr.log-target > td": {
                backgroundColor: alpha(theme.palette.primary.main, 0.18),
            },
        }),
        [theme],
    );

    const levelChips = LEVELS.map((level, l) => {
        const on = levels.has(level);
        return (
            <Chip
                key={level}
                label={\`\${LEVEL_LABELS[level]} \${integer.format(levelCounts[l])}\`}
                variant={on ? "filled" : "outlined"}
                color={(["error", "warning", "info", "default"] as const)[l]}
                onClick={() => toggleLevel(level)}
                aria-pressed={on}
                size="small"
            />
        );
    });

    const tailControls = (
        <Stack direction="row" sx={{ alignItems: "center", gap: 1.5 }}>
            <Choices
                label="Store"
                value={storeKind}
                options={STORES}
                onChange={(next) => {
                    setTarget(null);
                    setNewLines(0);
                    setStore(null);
                    setLoadError(null);
                    setGenerated(0);
                    setStoreKind(next);
                }}
            />
            <Button
                size="small"
                startIcon={tailing ? <PauseIcon /> : <PlayArrowIcon />}
                disabled={!store}
                onClick={() => setLive((v) => !v)}
            >
                {tailing ? "Pause tail" : "Resume tail"}
            </Button>
            <FormControlLabel
                control={
                    <Switch
                        size="small"
                        checked={follow}
                        onChange={(_, on) => (on ? startFollowing() : setFollow(false))}
                    />
                }
                label="Follow"
            />
        </Stack>
    );

    return (
        <Box sx={colors}>
            <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
                <Stack
                    direction="row"
                    useFlexGap
                    sx={{ flexWrap: "wrap", alignItems: "center", gap: 1.5 }}
                >
                    <TextField
                        inputRef={searchField}
                        size="small"
                        placeholder={regex ? "Regex" : "Search"}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape") {
                                setQuery("");
                                e.currentTarget.querySelector("input")?.blur();
                            }
                        }}
                        error={invalidRegex}
                        helperText={invalidRegex ? "Invalid pattern" : undefined}
                        sx={{ flex: "1 1 200px", maxWidth: 360 }}
                        slotProps={{
                            htmlInput: { "aria-label": "Search lines" },
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon fontSize="small" />
                                    </InputAdornment>
                                ),
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <Tooltip title="Regex search">
                                            <ToggleButton
                                                value="regex"
                                                size="small"
                                                selected={regex}
                                                onChange={() => setRegex((r) => !r)}
                                                aria-label="Regex"
                                                sx={{
                                                    py: 0,
                                                    px: 0.75,
                                                    fontFamily: "monospace",
                                                    border: 0,
                                                }}
                                            >
                                                .*
                                            </ToggleButton>
                                        </Tooltip>
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                    <Stack direction="row" sx={{ gap: 0.75 }}>
                        {levelChips}
                    </Stack>
                    {trace !== null && (
                        <Chip
                            size="small"
                            color="primary"
                            label="One trace"
                            onDelete={() => filterTrace(null)}
                        />
                    )}
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={<DownloadIcon />}
                        disabled={!store}
                        onClick={(e) => setExportAnchor(e.currentTarget)}
                    >
                        Export
                    </Button>
                    <Menu
                        anchorEl={exportAnchor}
                        open={!!exportAnchor}
                        onClose={() => setExportAnchor(null)}
                    >
                        <MenuItem onClick={() => exportLines("csv")}>CSV</MenuItem>
                        <MenuItem onClick={() => exportLines("xlsx")}>Excel</MenuItem>
                    </Menu>
                    <ShortcutHelp
                        shortcuts={SHORTCUTS}
                        open={helpOpen}
                        onOpenChange={setHelpOpen}
                    />
                </Stack>
            </Paper>

            {store && (
                <TimeBar
                    histogram={histogram}
                    minutes={minutes}
                    base={store.base}
                    range={range}
                    onRange={setRange}
                    actions={tailControls}
                />
            )}
            {!store && !loadError && (
                <Box sx={{ height: 112 }}>
                    <Progress
                        label={storeKind === "memory" ? "Lines built" : "Lines counted"}
                        done={generated}
                        total={LINES}
                    />
                </Box>
            )}
            {loadError && (
                <Alert
                    severity="error"
                    sx={{ mb: 1.5 }}
                    action={
                        <Button
                            color="inherit"
                            size="small"
                            onClick={() => {
                                setLoadError(null);
                                setGenerated(0);
                                setAttempt((a) => a + 1);
                            }}
                        >
                            Retry
                        </Button>
                    }
                >
                    Logs failed to load: {loadError}
                </Alert>
            )}

            <Box sx={{ position: "relative" }}>
                <HighlightContext value={pattern}>
                    <TraceContext value={filterTrace}>
                        <FooterContext value={footerInfo}>
                            {store ? (
                                <Grid<LogLine>
                                    key={store.store}
                                    apiRef={api}
                                    dataSource={store.source}
                                    plainCells
                                    columns={columns}
                                    features={FEATURES}
                                    headerActions={HEADER_ACTIONS}
                                    quickFilterRegex={regex}
                                    globalFilter={invalidRegex ? "" : search}
                                    onGlobalFilterChange={(v) => setQuery(String(v ?? ""))}
                                    columnFilters={columnFilters}
                                    onColumnFiltersChange={setColumnFilters}
                                    sorting={sorting}
                                    onSortingChange={(s) => {
                                        setSorting(s);
                                        if (s.length) setFollow(false);
                                    }}
                                    selection={SELECTION}
                                    rowSelection={rowSelection}
                                    onRowSelectionChange={onRowSelectionChange}
                                    getContextMenuItems={getContextMenuItems}
                                    rowClassName={rowClassName}
                                    slots={SLOTS}
                                    height={GRID_HEIGHT}
                                    scrollAnchor={follow ? "bottom" : undefined}
                                    onScrollEdgeChange={onScrollEdgeChange}
                                    aria-label="Log lines"
                                />
                            ) : (
                                <Box
                                    sx={{
                                        height: GRID_HEIGHT,
                                        border: 1,
                                        borderColor: "divider",
                                        borderRadius: 1,
                                    }}
                                />
                            )}
                        </FooterContext>
                    </TraceContext>
                </HighlightContext>
                {!follow && newLines > 0 && (
                    <Chip
                        color="primary"
                        icon={<SouthIcon />}
                        label={\`\${integer.format(newLines)} new lines\`}
                        onClick={startFollowing}
                        sx={{
                            position: "absolute",
                            left: "50%",
                            bottom: 48,
                            transform: "translateX(-50%)",
                            boxShadow: 3,
                            zIndex: 3,
                        }}
                    />
                )}
            </Box>
            <Paper variant="outlined" sx={{ mt: 1.5, height: PANE_HEIGHT, overflow: "hidden" }}>
                {selected ? (
                    <LineDetail line={selected} onAround={showAround} onTrace={filterTrace} />
                ) : (
                    <Stack sx={{ height: "100%", alignItems: "center", justifyContent: "center" }}>
                        <Typography color="text.secondary">No line selected</Typography>
                    </Stack>
                )}
            </Paper>
            <Snackbar
                open={toast !== null}
                autoHideDuration={toast === "Exporting" ? null : 4000}
                onClose={() => setToast(null)}
                message={toast}
            />
        </Box>
    );
}
`;export{e as default};