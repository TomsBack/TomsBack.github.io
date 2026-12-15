var e=`import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FindReplaceIcon from "@mui/icons-material/FindReplace";
import InsightsIcon from "@mui/icons-material/Insights";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import SaveIcon from "@mui/icons-material/Save";
import ShuffleIcon from "@mui/icons-material/Shuffle";
import StorageIcon from "@mui/icons-material/Storage";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import {
    Box,
    Button,
    Chip,
    IconButton,
    LinearProgress,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    Stack,
    Tab,
    Tabs,
    ToggleButton,
    Tooltip,
    Typography,
} from "@mui/material";
import { alpha, type Theme } from "@mui/material/styles";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type JSX,
} from "react";

import {
    exportWorkbook,
    workbookSheet,
    GridImportButton,
    GridImportDropZone,
    useGridImport,
    type GridApi,
    type GridWorkbookSheet,
    type GridColumnDef,
    type GridImportResult,
} from "../../../../../index";
import type { AtlasModuleProps } from "../../contract";
import CompareDialog, { versionLabel, type VersionPick } from "./CompareDialog";
import CompareView, { type CompareModel } from "./CompareView";
import DataSheet, { indexRows, type DataSheetModel } from "./DataSheet";
import {
    buildRows,
    eachSliced,
    columnsFor,
    DATASETS,
    STOCK_FORMATS,
    type DatasetId,
    type SheetRow,
} from "./datasets";
import { forecastColumns, forecastRows, forecastValues, type ForecastRow } from "./forecast";
import ForecastSheet from "./ForecastSheet";
import { samplePriceList } from "./sampleFile";
import { studioText, type StudioText } from "./text";
import { compareRows, diffVersions, sampleChanges, type SheetVersion } from "./versions";

interface DataEntry {
    readonly kind: "dataset" | "import";
    readonly id: string;
    readonly dataset?: DatasetId;
    /** Imported sheets: the file's sheet name. */
    readonly name?: string;
    readonly data: DataSheetModel | null;
    /** Imported sheets bring their own columns; datasets build theirs in the sheet's language. */
    readonly columns?: GridColumnDef<SheetRow>[];
    readonly loaded: number;
    readonly versions: readonly SheetVersion[];
    readonly dirty: boolean;
}

interface CompareEntry {
    readonly kind: "compare";
    readonly id: string;
    readonly of: string;
    readonly from: VersionPick;
    readonly to: VersionPick;
    readonly model: CompareModel | null;
}

type Entry = { readonly kind: "forecast"; readonly id: "forecast" } | DataEntry | CompareEntry;

const DATASET_ORDER: readonly DatasetId[] = [
    "products",
    "suppliers",
    "warehouses",
    "customers",
    "stock",
];

const FILL = { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } as const;
const FORECAST: Entry = { kind: "forecast", id: "forecast" };

const isDataset = (id: unknown): id is DatasetId =>
    typeof id === "string" && DATASET_ORDER.includes(id as DatasetId);

const entryTitle = (entry: Entry, entries: readonly Entry[], text: StudioText): string => {
    switch (entry.kind) {
        case "forecast":
            return text.datasets.forecast;
        case "compare": {
            const of = entries.find((e) => e.id === entry.of);
            const name = of ? entryTitle(of, entries, text) : "";
            return \`\${name}: \${text.compareTitle(versionLabel(text, entry.from), versionLabel(text, entry.to))}\`;
        }
        default:
            return entry.dataset ? text.datasets[entry.dataset] : (entry.name ?? text.newSheet);
    }
};

const entryIcon = (entry: Entry) =>
    entry.kind === "forecast" ? (
        <InsightsIcon fontSize="small" />
    ) : entry.kind === "compare" ? (
        <CompareArrowsIcon fontSize="small" />
    ) : entry.kind === "import" ? (
        <DescriptionIcon fontSize="small" />
    ) : (
        <StorageIcon fontSize="small" />
    );

const sheetStyles = (t: Theme) => ({
    "& .studio-title td": {
        fontWeight: 700,
        backgroundColor: alpha(t.palette.primary.main, 0.1),
        color: t.palette.primary.main,
    },
    "& .studio-total td": { fontWeight: 700, borderTop: \`2px solid \${t.palette.divider}\` },
    "& .studio-low": { color: t.palette.warning.main, fontWeight: 600 },
    "& .studio-empty": { color: t.palette.error.main, fontWeight: 700 },
    "& .studio-diff-added td": { backgroundColor: alpha(t.palette.success.main, 0.08) },
    "& .studio-diff-removed td": {
        backgroundColor: alpha(t.palette.error.main, 0.08),
        textDecoration: "line-through",
        textDecorationColor: alpha(t.palette.error.main, 0.6),
    },
    "& .studio-diff-before td.studio-diff-cell": {
        backgroundColor: alpha(t.palette.error.main, 0.22),
    },
    "& .studio-diff-after td.studio-diff-cell": {
        backgroundColor: alpha(t.palette.success.main, 0.24),
        fontWeight: 600,
    },
    "& .studio-diff-before td": { color: t.palette.text.secondary },
});

/** The data studio: a workbook of sheets from Atlas datasets, files and a forecast. */
export default function StudioView({
    workspace,
    params,
    state,
    onStateChange,
}: AtlasModuleProps): JSX.Element {
    const text = studioText(workspace.language);
    const [entries, setEntries] = useState<readonly Entry[]>(() => [FORECAST]);
    const [active, setActive] = useState<string>("forecast");
    const [forecast, setForecast] = useState<ForecastRow[]>(() => forecastRows(text));
    const [profiles, setProfiles] = useState(false);
    const [compareOpen, setCompareOpen] = useState(false);
    const [applying, setApplying] = useState(false);
    const [openMenu, setOpenMenu] = useState<HTMLElement | null>(null);
    const aborts = useRef(new Map<string, AbortController>());
    const forecastApi = useRef<GridApi<ForecastRow> | null>(null);
    const sheetApi = useRef<GridApi<SheetRow> | null>(null);
    const counter = useRef(0);

    const update = useCallback(
        (id: string, change: (e: Entry) => Entry) =>
            setEntries((all) => all.map((e) => (e.id === id ? change(e) : e))),
        [],
    );

    const opened = useRef(new Set<string>(["forecast"]));
    const openDataset = useCallback(
        (dataset: DatasetId, show = true) => {
            if (show) setActive(dataset);
            if (opened.current.has(dataset)) return;
            opened.current.add(dataset);
            const entry: DataEntry = {
                kind: "dataset",
                id: dataset,
                dataset,
                data: null,
                loaded: 0,
                versions: [],
                dirty: false,
            };
            setEntries((all) => [...all, entry]);
            const abort = new AbortController();
            aborts.current.set(dataset, abort);
            const spec = DATASETS[dataset];
            let shown = 0;
            void buildRows(spec.count, spec.row, abort.signal, (done) => {
                // A render per 5% keeps the bar moving without a render per slice.
                if (done - shown < spec.count / 20 && done < spec.count) return;
                shown = done;
                update(dataset, (e) => ({ ...(e as DataEntry), loaded: done }));
            }).then(async (rows) => {
                const index = rows && (await indexRows(rows, abort.signal));
                if (!rows || !index) return;
                aborts.current.delete(dataset);
                const data: DataSheetModel = {
                    rows,
                    index,
                    formats: dataset === "stock" ? STOCK_FORMATS : undefined,
                };
                const original = {
                    id: \`\${dataset}-0\`,
                    index: 0,
                    at: new Date(),
                    rows: rows.slice(),
                };
                update(dataset, (e) => ({
                    ...(e as DataEntry),
                    data,
                    loaded: rows.length,
                    versions: [original],
                }));
            });
        },
        [update],
    );

    // Reopens the datasets of a saved workspace, then follows links (\`{ sheet }\`).
    useEffect(() => {
        const open = Array.isArray(state.open) ? state.open : [];
        // Opening starts a sliced load: an effect's job, not render's.
        // oxlint-disable-next-line react/set-state-in-effect
        for (const id of open) if (isDataset(id)) openDataset(id, false);
        if (
            typeof state.sheet === "string" &&
            (state.sheet === "forecast" || isDataset(state.sheet))
        )
            setActive(state.sheet);
        // Read once on mount, as the contract asks.
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        const sheet = params?.sheet;
        // A link from the shell arrives as new params: this syncs the open sheet to it.
        // oxlint-disable-next-line react/set-state-in-effect
        if (sheet === "forecast") setActive("forecast");
        else if (isDataset(sheet)) openDataset(sheet);
    }, [params, openDataset]);

    const datasetIds = entries.flatMap((e) =>
        e.kind === "dataset" && e.dataset ? [e.dataset] : [],
    );
    const openKey = datasetIds.join(",");
    // The shell may pass a new callback each render: only a changed value reports.
    const report = useRef(onStateChange);
    useLayoutEffect(() => {
        report.current = onStateChange;
    });
    useEffect(() => {
        const sheet = isDataset(active) || active === "forecast" ? active : undefined;
        report.current({ sheet, open: openKey ? openKey.split(",") : [] });
    }, [active, openKey]);

    useEffect(() => {
        const all = aborts.current;
        return () => {
            for (const a of all.values()) a.abort();
        };
    }, []);

    const addImport = useCallback(
        async (result: GridImportResult<Record<string, unknown>>) => {
            const id = \`import-\${++counter.current}\`;
            const rows = new Array<SheetRow>(result.rows.length);
            const index = new Map<string, number>();
            await eachSliced(
                rows.length,
                (i) => {
                    const r = result.rows[i];
                    rows[i] = { ...r, id: String(r.id ?? i + 1) };
                    index.set(rows[i].id, i);
                },
                new AbortController().signal,
            );
            const merges = result.merges
                .filter((m) => m.rowIndex >= 0 && rows[m.rowIndex])
                .map((m) => ({
                    id: rows[m.rowIndex].id,
                    field: m.field,
                    rowSpan: m.rowSpan,
                    colSpan: m.colSpan,
                }));
            const columns = result.columns.map(
                (c) => ({ ...c, meta: { ...c.meta, editable: true } }) as GridColumnDef<SheetRow>,
            );
            const entry: DataEntry = {
                kind: "import",
                id,
                name: result.sheetName,
                columns,
                data: {
                    rows,
                    index,
                    merges,
                    formats: result.conditionalFormatting as DataSheetModel["formats"],
                    formulas: result.formulas.length > 0,
                },
                loaded: rows.length,
                versions: [{ id: \`\${id}-0\`, index: 0, at: new Date(), rows: rows.slice() }],
                dirty: false,
            };
            setEntries((all) => [...all, entry]);
            setActive(id);
            workspace.notify({ text: text.sheetImported(result.sheetName), tone: "success" });
        },
        [workspace, text],
    );
    const imports = { onImport: addImport, keepStyles: true, formulas: true, locale: text.grid };
    const sample = useGridImport<Record<string, unknown>>(imports);

    const current = entries.find((e) => e.id === active) ?? FORECAST;
    const title = entryTitle(current, entries, text);
    const dataEntry = current.kind === "dataset" || current.kind === "import" ? current : null;

    const datasetId = dataEntry?.dataset;
    const importColumns = dataEntry?.columns;
    const columns = useMemo(
        () => (datasetId ? columnsFor(DATASETS[datasetId].fields, text) : (importColumns ?? [])),
        [datasetId, importColumns, text],
    );
    const fields = useMemo(() => columns.map((c) => String(c.id)), [columns]);

    const markEdited = useCallback(() => {
        if (dataEntry && !dataEntry.dirty)
            update(dataEntry.id, (e) => ({ ...(e as DataEntry), dirty: true }));
    }, [dataEntry, update]);

    const saveVersion = () => {
        if (!dataEntry?.data) return;
        const index = dataEntry.versions.length;
        const version: SheetVersion = {
            id: \`\${dataEntry.id}-\${index}\`,
            index,
            at: new Date(),
            rows: dataEntry.data.rows.slice(),
        };
        update(dataEntry.id, (e) => ({
            ...(e as DataEntry),
            versions: [...(e as DataEntry).versions, version],
            dirty: false,
        }));
        workspace.notify({ text: text.versionSaved(versionLabel(text, index)), tone: "success" });
    };

    const applySample = async () => {
        if (!dataEntry?.data || applying) return;
        const before = dataEntry.data.rows;
        const abort = new AbortController();
        setApplying(true);
        const sample = await sampleChanges(
            before,
            fields,
            dataEntry.versions.length + 1,
            abort.signal,
        );
        const rows = sample?.rows;
        const index = rows && (await indexRows(rows, abort.signal));
        setApplying(false);
        if (!sample || !rows || !index) return;
        const data: DataSheetModel = { ...dataEntry.data, rows, index };
        update(dataEntry.id, (e) => ({ ...(e as DataEntry), data, dirty: true }));
        workspace.notify({ text: text.changesApplied(sample.touched), tone: "info" });
    };

    const compare = (from: VersionPick, to: VersionPick) => {
        if (!dataEntry?.data) return;
        const rowsOf = (pick: VersionPick) =>
            pick === "current"
                ? dataEntry.data!.rows.slice()
                : (dataEntry.versions.find((v) => v.index === pick)?.rows ?? []);
        const id = \`compare-\${++counter.current}\`;
        const of = dataEntry.id;
        const abort = new AbortController();
        aborts.current.set(id, abort);
        setEntries((all) => [...all, { kind: "compare", id, of, from, to, model: null }]);
        setActive(id);
        const sheetColumns = columns;
        void diffVersions(rowsOf(from), rowsOf(to), fields, abort.signal).then(async (diff) => {
            const view = diff && (await compareRows(diff, abort.signal));
            aborts.current.delete(id);
            if (!diff || !view) return;
            update(id, (e) => ({
                ...(e as CompareEntry),
                model: { diff, view, columns: sheetColumns },
            }));
        });
    };

    const close = (id: string) => {
        aborts.current.get(id)?.abort();
        aborts.current.delete(id);
        opened.current.delete(id);
        const at = entries.findIndex((e) => e.id === id);
        const next = entries.filter((e) => e.id !== id && !(e.kind === "compare" && e.of === id));
        setEntries(next);
        if (!next.some((e) => e.id === active))
            setActive(next[Math.min(at, next.length - 1)]?.id ?? "forecast");
    };

    const exportSheet = () => {
        const api = current.kind === "forecast" ? forecastApi.current : sheetApi.current;
        void api?.exportRows("xlsx", { fileName: title });
    };

    // Every sheet in one file: the open one through its grid (formulas, filters), the rest from rows.
    const exportAll = () => {
        const sheets: GridWorkbookSheet[] = [];
        for (const entry of entries) {
            const sheetName = entryTitle(entry, entries, text);
            if (entry.kind === "compare") continue;
            if (entry.id === current.id) {
                const api = entry.kind === "forecast" ? forecastApi : sheetApi;
                sheets.push({ apiRef: api as GridWorkbookSheet["apiRef"] & object, sheetName });
            } else if (entry.kind === "forecast")
                sheets.push(
                    workbookSheet<ForecastRow>({
                        rows: forecastValues(forecast),
                        columns: forecastColumns(text),
                        sheetName,
                    }),
                );
            else if (entry.data)
                sheets.push(
                    workbookSheet<SheetRow>({
                        rows: entry.data.rows,
                        columns: entry.dataset
                            ? columnsFor(DATASETS[entry.dataset].fields, text)
                            : (entry.columns ?? []),
                        sheetName,
                    }),
                );
        }
        void exportWorkbook(sheets, { fileName: text.workbookFile });
    };

    return (
        <Stack sx={{ height: "100%", minHeight: 0, gap: 1, p: { xs: 1, sm: 1.5 } }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}
            >
                <Button
                    size="small"
                    variant="contained"
                    startIcon={<TableChartIcon />}
                    onClick={(e) => setOpenMenu(e.currentTarget)}
                    aria-haspopup="menu"
                >
                    {text.openDataset}
                </Button>
                <Menu anchorEl={openMenu} open={!!openMenu} onClose={() => setOpenMenu(null)}>
                    <MenuItem
                        onClick={() => {
                            setOpenMenu(null);
                            setActive("forecast");
                        }}
                    >
                        <ListItemIcon>
                            <InsightsIcon fontSize="small" />
                        </ListItemIcon>
                        <ListItemText primary={text.datasets.forecast} />
                    </MenuItem>
                    {DATASET_ORDER.map((id) => (
                        <MenuItem
                            key={id}
                            onClick={() => {
                                setOpenMenu(null);
                                openDataset(id);
                            }}
                        >
                            <ListItemIcon>
                                <StorageIcon fontSize="small" />
                            </ListItemIcon>
                            <ListItemText
                                primary={text.datasets[id]}
                                secondary={text.rows(DATASETS[id].count)}
                            />
                        </MenuItem>
                    ))}
                </Menu>
                <GridImportButton<Record<string, unknown>> {...imports} showLabel />
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<UploadFileIcon />}
                    onClick={() => sample.start(samplePriceList())}
                >
                    {text.sampleFile}
                </Button>
                <Box sx={{ flex: 1 }} />
                {dataEntry && (
                    <>
                        <Button
                            size="small"
                            startIcon={<SaveIcon />}
                            disabled={!dataEntry.data || !dataEntry.dirty}
                            onClick={saveVersion}
                        >
                            {text.saveVersion}
                        </Button>
                        <Button
                            size="small"
                            startIcon={<CompareArrowsIcon />}
                            disabled={!dataEntry.data}
                            onClick={() => setCompareOpen(true)}
                        >
                            {text.compare}
                        </Button>
                        <Button
                            size="small"
                            startIcon={<ShuffleIcon />}
                            disabled={!dataEntry.data || applying}
                            onClick={() => void applySample()}
                        >
                            {text.sampleChanges}
                        </Button>
                        <Button
                            size="small"
                            startIcon={<FindReplaceIcon />}
                            disabled={!dataEntry.data}
                            onClick={() => sheetApi.current?.openFind(undefined, { replace: true })}
                        >
                            {text.findReplace}
                        </Button>
                        <ToggleButton
                            value="profiles"
                            size="small"
                            selected={profiles}
                            onChange={() => setProfiles((p) => !p)}
                            sx={{ px: 1.25 }}
                        >
                            {text.profiles}
                        </ToggleButton>
                    </>
                )}
                {current.kind !== "compare" && (
                    <Button size="small" startIcon={<DownloadIcon />} onClick={exportSheet}>
                        {text.exportSheet}
                    </Button>
                )}
                <Button size="small" startIcon={<LibraryBooksIcon />} onClick={exportAll}>
                    {text.exportWorkbook}
                </Button>
            </Stack>

            <GridImportDropZone<Record<string, unknown>> {...imports} sx={FILL}>
                <Box
                    sx={(t) => ({
                        flex: 1,
                        minHeight: 0,
                        display: "flex",
                        flexDirection: "column",
                        ...sheetStyles(t),
                    })}
                >
                    {current.kind === "forecast" && (
                        <ForecastSheet
                            rows={forecast}
                            onRowsChange={setForecast}
                            text={text}
                            apiRef={forecastApi}
                        />
                    )}
                    {dataEntry &&
                        (dataEntry.data ? (
                            <DataSheet
                                key={dataEntry.id}
                                sheet={dataEntry.data}
                                columns={columns}
                                text={text}
                                profiles={profiles}
                                apiRef={sheetApi}
                                label={title}
                                onEdited={markEdited}
                            />
                        ) : (
                            <LoadingSheet
                                text={text}
                                done={dataEntry.loaded}
                                total={dataEntry.dataset ? DATASETS[dataEntry.dataset].count : 0}
                            />
                        ))}
                    {current.kind === "compare" &&
                        (current.model ? (
                            <CompareView
                                key={current.id}
                                model={current.model}
                                text={text}
                                title={title}
                            />
                        ) : (
                            <LoadingSheet text={text} done={0} total={0} label={text.comparing} />
                        ))}
                </Box>
            </GridImportDropZone>

            <Stack
                direction="row"
                sx={{
                    alignItems: "center",
                    gap: 1,
                    borderTop: 1,
                    borderColor: "divider",
                    minHeight: 40,
                }}
            >
                <Tabs
                    value={current.id}
                    onChange={(_, id: string) => setActive(id)}
                    variant="scrollable"
                    scrollButtons="auto"
                    aria-label={text.sheets}
                    sx={{ flex: 1, minHeight: 36, "& .MuiTab-root": { minHeight: 36, py: 0.5 } }}
                >
                    {entries.map((e) => (
                        <Tab
                            key={e.id}
                            value={e.id}
                            icon={entryIcon(e)}
                            iconPosition="start"
                            label={entryTitle(e, entries, text)}
                            sx={{ textTransform: "none" }}
                        />
                    ))}
                </Tabs>
                {dataEntry?.dirty && <Chip size="small" label={text.edited} />}
                <Tooltip title={text.addSheet}>
                    <IconButton
                        size="small"
                        aria-label={text.addSheet}
                        onClick={(e) => setOpenMenu(e.currentTarget)}
                    >
                        <AddIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                {current.kind !== "forecast" && (
                    <Tooltip title={text.closeSheet}>
                        <IconButton
                            size="small"
                            aria-label={text.closeSheet}
                            onClick={() => close(current.id)}
                        >
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )}
            </Stack>
            {sample.element}
            {dataEntry && compareOpen && (
                <CompareDialog
                    open
                    versions={dataEntry.versions}
                    text={text}
                    onClose={() => setCompareOpen(false)}
                    onCompare={compare}
                />
            )}
        </Stack>
    );
}

function LoadingSheet({
    text,
    done,
    total,
    label,
}: {
    text: StudioText;
    done: number;
    total: number;
    label?: string;
}): JSX.Element {
    return (
        <Stack sx={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 1.5, p: 4 }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {label ?? text.loading}
                {total > 0 && \`: \${text.rows(done)} / \${text.num(total)}\`}
            </Typography>
            <LinearProgress
                variant={total > 0 ? "determinate" : "indeterminate"}
                value={total > 0 ? (done / total) * 100 : undefined}
                sx={{ width: "min(320px, 80%)" }}
                aria-label={label ?? text.loading}
            />
        </Stack>
    );
}
`;export{e as default};