var e=`import ArchiveIcon from "@mui/icons-material/Archive";
import DeleteIcon from "@mui/icons-material/Delete";
import DraftsIcon from "@mui/icons-material/Drafts";
import InboxIcon from "@mui/icons-material/Inbox";
import LabelIcon from "@mui/icons-material/Label";
import MarkEmailUnreadIcon from "@mui/icons-material/MarkEmailUnread";
import StarIcon from "@mui/icons-material/Star";
import {
    Box,
    Button,
    Divider,
    FormControlLabel,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Paper,
    Snackbar,
    Stack,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { alpha, createTheme, ThemeProvider, type Theme } from "@mui/material/styles";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type JSX } from "react";

import {
    createServerDataSource,
    Grid,
    useGridApiRef,
    type DataSourceRequest,
    type GridNoResultsOverlayProps,
    type GridRow,
    type GridShortcut,
    type GridShortcuts,
    type GridState,
} from "../../../index";
import { integer, rowsParam } from "../../data/d3-random";
import { type Shortcut, ShortcutHelp } from "../../shell/shortcutHelp";
import { mailColumns, StarContext } from "./mailColumns";
import { LABELS, type Mail, MailServer } from "./mailServer";
import { type PaneAction, ReadingPane } from "./readingPane";

const MESSAGES = rowsParam(100_000);
const onPage = (run: () => void): GridShortcut<Mail> => ({ handler: run, scope: "page" });

const FEATURES = {
    pagination: false,
    quickFilter: true,
    grouping: false,
    groupingZone: false,
    columnFilters: false,
    commandPalette: true,
} as const;
const SELECTION = { clickMode: "none", drag: false } as const;
const NO_SELECT_ALL: GridState["rowSelectionAll"] = { type: "include", ids: [] };
const LIST_HEIGHT = "max(460px, calc(100vh - 330px))";

const SHORTCUTS: Shortcut[] = [
    { keys: "J / K", action: "Next or previous conversation" },
    { keys: "E", action: "Archive" },
    { keys: "#", action: "Delete" },
    { keys: "S", action: "Star" },
    { keys: "U", action: "Mark unread" },
    { keys: "/", action: "Search" },
    { keys: "Ctrl+K", action: "Commands" },
    { keys: "?", action: "Shortcuts" },
];

/** Folder and label entries: each is a search. */
const FOLDERS = [
    { search: "", label: "Inbox", icon: <InboxIcon fontSize="small" />, count: "inbox" },
    {
        search: "is:unread",
        label: "Unread",
        icon: <DraftsIcon fontSize="small" />,
        count: "unread",
    },
    {
        search: "is:starred",
        label: "Starred",
        icon: <StarIcon fontSize="small" />,
        count: "starred",
    },
    {
        search: "in:archive",
        label: "Archive",
        icon: <ArchiveIcon fontSize="small" />,
        count: "archive",
    },
] as const;

type Layout = "right" | "bottom";
type Action = "archive" | "delete" | "read" | "unread" | "star" | "unstar";
const DONE: Record<Action, string> = {
    archive: "Archived",
    delete: "Deleted",
    read: "Marked read",
    unread: "Marked unread",
    star: "Starred",
    unstar: "Unstarred",
};

function NoMessages({ onClear }: GridNoResultsOverlayProps): JSX.Element {
    return (
        <Stack sx={{ alignItems: "center", gap: 1 }}>
            <Typography color="text.secondary">No messages</Typography>
            <Button size="small" onClick={onClear}>
                Clear search
            </Button>
        </Stack>
    );
}
const SLOTS = { noResultsOverlay: NoMessages };

const appTheme = (outer: Theme) =>
    createTheme(outer, {
        palette: {
            primary: { main: outer.palette.mode === "dark" ? "#8ab4f8" : "#1a5fb4" },
            ...(outer.palette.mode === "light" && { background: { default: "#f6f8fc" } }),
        },
        shape: { borderRadius: 16 },
        components: {
            MuiButton: { styleOverrides: { root: { textTransform: "none" } } },
            MuiToggleButton: { styleOverrides: { root: { textTransform: "none" } } },
        },
    });

export default function InboxDemo(): JSX.Element {
    return (
        <ThemeProvider theme={appTheme}>
            <Inbox />
        </ThemeProvider>
    );
}

const threadOf = (id: string) => Number(id.slice(1));

function Inbox(): JSX.Element {
    const server = useMemo(() => new MailServer(MESSAGES), []);
    const source = useMemo(
        () =>
            createServerDataSource<Mail>({
                getRows: ({ start, end, query, request }, { signal }) => {
                    const keys = (request as DataSourceRequest).groupKeys;
                    const sort = query.sort[0];
                    return server.rows(
                        {
                            search: query.quickFilter ?? "",
                            sortField: sort?.field ?? null,
                            desc: sort ? sort.direction === "desc" : true,
                            thread: keys?.length ? Number(keys[0]) : null,
                            start,
                            end,
                        },
                        signal,
                    );
                },
                getRowId: (m) => m.id,
                getGroupKey: (m) => String(m.thread),
                getChildrenCount: (m) => m.childrenCount,
                blockSize: 100,
                debounceMs: 80,
            }),
        [server],
    );
    useEffect(() => () => source.dispose?.(), [source]);
    const columns = useMemo(() => mailColumns(server.now), [server]);
    const version = useSyncExternalStore(server.subscribe, server.getVersion);
    const counts = useSyncExternalStore(server.subscribe, server.getCounts);

    const api = useGridApiRef<Mail>();
    const [search, setSearch] = useState("");
    // Side by side only where the list keeps room for its columns.
    const [layout, setLayout] = useState<Layout>(() =>
        window.innerWidth >= 1600 ? "right" : "bottom",
    );
    const [failing, setFailing] = useState(false);
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({});
    const [selectAll, setSelectAll] = useState(NO_SELECT_ALL);
    const [open, setOpen] = useState<string | null>(null);
    const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
    const [helpOpen, setHelpOpen] = useState(false);

    // Every change goes to the server, then the rows on screen load again.
    const run = useCallback(
        (action: Action, model: { type: "include" | "exclude"; ids: readonly string[] }) => {
            const ids = model.ids.filter((id) => id.startsWith("t"));
            const changed = server.apply(action, { type: model.type, ids }, search);
            source.refresh();
            const gone = action === "archive" || action === "delete";
            const covered = model.type === "include" ? ids.map(threadOf) : null;
            setToast({
                text: \`\${DONE[action]}: \${integer.format(changed)} \${changed === 1 ? "conversation" : "conversations"}\`,
                undo:
                    gone && covered
                        ? () => {
                              server.restore(covered);
                              source.refresh();
                              setToast({ text: "Undone" });
                          }
                        : undefined,
            });
            return changed;
        },
        [server, source, search],
    );

    const openRow = useCallback(
        (row: GridRow<Mail>) => {
            const thread = row.original.thread;
            setOpen(\`t\${thread}\`);
            if (row.original.unread) {
                server.apply("read", { type: "include", ids: [\`t\${thread}\`] }, search);
                source.refresh();
            }
        },
        [server, source, search],
    );

    const toggleStar = useCallback(
        (mail: Mail) => run(mail.starred ? "unstar" : "star", { type: "include", ids: [mail.id] }),
        [run],
    );

    const paneAction = useCallback(
        (a: PaneAction) => {
            if (!open) return;
            const starred = server.thread(threadOf(open))?.starred;
            const action: Action = a === "star" ? (starred ? "unstar" : "star") : a;
            run(action, { type: "include", ids: [open] });
            if (action === "archive" || action === "delete") setOpen(null);
        },
        [open, run, server],
    );

    // J and K walk the loaded rows; the open row scrolls into view.
    const step = (by: 1 | -1) => {
        const rows = api.current?.table.getRowModel().rows ?? [];
        const at = rows.findIndex((r) => r.id === open);
        const next = rows[at < 0 ? 0 : at + by];
        if (next && next.original.kind === "thread") openRow(next);
        else if (next) setOpen(\`t\${next.original.thread}\`);
    };
    useEffect(() => {
        if (open) void api.current?.scrollToRow(open);
    }, [open, api]);

    // Page keys: they work in the list and anywhere outside a text field, menu or dialog.
    const shortcuts: GridShortcuts<Mail> = {
        j: onPage(() => step(1)),
        k: onPage(() => step(-1)),
        e: onPage(() => paneAction("archive")),
        "#": onPage(() => paneAction("delete")),
        s: onPage(() => paneAction("star")),
        u: onPage(() => paneAction("unread")),
        "/": onPage(() => void api.current?.focusQuickFilter()),
        "?": onPage(() => setHelpOpen((o) => !o)),
    };

    const rowClassName = useCallback(
        (row: GridRow<Mail>) => {
            const m = row.original;
            let c = m.unread ? "mail-unread" : "";
            if (m.bucketStart) c += " mail-bucket";
            if (m.kind === "message") c += " mail-message";
            if (row.id === open) c += " mail-open";
            return c;
        },
        [open],
    );

    const selectedCount =
        selectAll.type === "exclude"
            ? -1
            : Object.keys(rowSelection).filter((id) => rowSelection[id]).length;
    const bulk = (action: Action) => {
        const model = api.current?.getRowSelectionModel();
        if (!model) return;
        run(action, model);
        setRowSelection({});
        setSelectAll(NO_SELECT_ALL);
    };

    const sx = (theme: Theme) => ({
        "& tr.mail-unread td": { fontWeight: 700 },
        "& tr.mail-unread .mail-snippet": { fontWeight: 400 },
        "& tr.mail-bucket td": { borderTop: \`2px solid \${theme.palette.primary.main}\` },
        "& tr.mail-message td": { color: theme.palette.text.secondary },
        "& tr.mail-open td": { backgroundColor: alpha(theme.palette.primary.main, 0.12) },
        "& .mail-subject": { mr: 1 },
        "& .mail-snippet": { color: theme.palette.text.secondary },
        "& .mail-count": { color: theme.palette.text.secondary, fontWeight: 400 },
        "& .mail-star": {
            border: 0,
            background: "none",
            p: 0,
            cursor: "pointer",
            display: "flex",
            color: theme.palette.text.disabled,
        },
        "& .mail-star.on": { color: theme.palette.warning.main },
        "& .mail-labels": { display: "flex", gap: 0.5, overflow: "hidden" },
        "& .mail-label": {
            fontSize: 11,
            fontWeight: 500,
            px: 0.75,
            py: 0.125,
            borderRadius: 1,
            bgcolor: alpha(theme.palette.primary.main, 0.12),
            color: theme.palette.text.primary,
        },
        "& .mail-label-finance": { bgcolor: alpha(theme.palette.success.main, 0.16) },
        "& .mail-label-travel": { bgcolor: alpha(theme.palette.info.main, 0.16) },
        "& .mail-label-personal": { bgcolor: alpha(theme.palette.secondary.main, 0.16) },
        "& .mail-label-updates": { bgcolor: alpha(theme.palette.warning.main, 0.16) },
        "& .mail-date": {
            display: "flex",
            gap: 0.75,
            alignItems: "baseline",
            whiteSpace: "nowrap",
        },
        "& .mail-bucket-name": {
            fontSize: 11,
            fontWeight: 700,
            color: theme.palette.primary.main,
            textTransform: "uppercase",
        },
    });

    const paneSize = layout === "right" ? { width: "38%", minWidth: 320 } : { height: 240 };
    return (
        <Box sx={sx}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ alignItems: "center", gap: 1.5, mb: 1.5, flexWrap: "wrap" }}
            >
                <Box
                    sx={{ minHeight: 36, display: "flex", alignItems: "center", gap: 1, flex: 1 }}
                    role="toolbar"
                    aria-label="Selected conversations"
                >
                    {selectedCount !== 0 ? (
                        <>
                            <Typography variant="body2" sx={{ mr: 1 }}>
                                <output aria-label="Selected">
                                    {selectedCount < 0
                                        ? "All matching"
                                        : integer.format(selectedCount)}
                                </output>{" "}
                                selected
                            </Typography>
                            <Button
                                size="small"
                                startIcon={<ArchiveIcon />}
                                onClick={() => bulk("archive")}
                            >
                                Archive
                            </Button>
                            <Button
                                size="small"
                                startIcon={<DeleteIcon />}
                                onClick={() => bulk("delete")}
                            >
                                Delete
                            </Button>
                            <Button
                                size="small"
                                startIcon={<DraftsIcon />}
                                onClick={() => bulk("read")}
                            >
                                Mark read
                            </Button>
                            <Button
                                size="small"
                                startIcon={<MarkEmailUnreadIcon />}
                                onClick={() => bulk("unread")}
                            >
                                Mark unread
                            </Button>
                            <Button
                                size="small"
                                startIcon={<StarIcon />}
                                onClick={() => bulk("star")}
                            >
                                Star
                            </Button>
                        </>
                    ) : (
                        <Typography variant="body2" color="text.secondary">
                            {integer.format(server.messageCount)} messages in{" "}
                            {integer.format(server.threadCount)} conversations
                        </Typography>
                    )}
                </Box>
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={layout}
                    onChange={(_, v: Layout | null) => v && setLayout(v)}
                    aria-label="Reading pane"
                >
                    <ToggleButton value="right">Right</ToggleButton>
                    <ToggleButton value="bottom">Bottom</ToggleButton>
                </ToggleButtonGroup>
                <FormControlLabel
                    control={
                        <Switch
                            size="small"
                            checked={failing}
                            onChange={(_, on) => {
                                server.setFailing(on);
                                setFailing(on);
                            }}
                        />
                    }
                    label="Server errors"
                />
                <ShortcutHelp shortcuts={SHORTCUTS} open={helpOpen} onOpenChange={setHelpOpen} />
            </Stack>

            <Stack direction="row" sx={{ gap: 1.5, alignItems: "stretch" }}>
                <Paper
                    variant="outlined"
                    component="nav"
                    aria-label="Folders and labels"
                    sx={{ width: 200, flex: "none", py: 0.5 }}
                >
                    <List dense>
                        {FOLDERS.map((f) => (
                            <ListItemButton
                                key={f.label}
                                selected={search === f.search}
                                onClick={() => setSearch(f.search)}
                            >
                                <ListItemIcon sx={{ minWidth: 34 }}>{f.icon}</ListItemIcon>
                                <ListItemText primary={f.label} />
                                <Typography variant="caption" color="text.secondary">
                                    {integer.format(counts[f.count])}
                                </Typography>
                            </ListItemButton>
                        ))}
                    </List>
                    <Divider />
                    <List dense aria-label="Labels">
                        {LABELS.map((l) => {
                            const s = \`label:\${l.toLowerCase()}\`;
                            return (
                                <ListItemButton
                                    key={l}
                                    selected={search === s}
                                    onClick={() => setSearch(s)}
                                >
                                    <ListItemIcon sx={{ minWidth: 34 }}>
                                        <LabelIcon fontSize="small" />
                                    </ListItemIcon>
                                    <ListItemText primary={l} />
                                    <Typography variant="caption" color="text.secondary">
                                        {integer.format(counts.labels[l])}
                                    </Typography>
                                </ListItemButton>
                            );
                        })}
                    </List>
                </Paper>
                <Stack
                    direction={layout === "right" ? "row" : "column"}
                    sx={{ flex: 1, minWidth: 0, gap: 1.5 }}
                >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <StarContext value={toggleStar}>
                            <Grid<Mail>
                                apiRef={api}
                                dataSource={source}
                                treeData
                                plainCells
                                columns={columns}
                                features={FEATURES}
                                selection={SELECTION}
                                isRowSelectable={(row) => row.original.kind === "thread"}
                                rowSelection={rowSelection}
                                onRowSelectionChange={setRowSelection}
                                rowSelectionAll={selectAll}
                                onRowSelectionAllChange={setSelectAll}
                                globalFilter={search}
                                onGlobalFilterChange={(v) => setSearch(String(v ?? ""))}
                                onRowClick={({ rowNode }) => openRow(rowNode)}
                                rowClassName={rowClassName}
                                shortcuts={shortcuts}
                                slots={SLOTS}
                                rowHeight={40}
                                height={
                                    layout === "right"
                                        ? LIST_HEIGHT
                                        : "max(320px, calc(100vh - 582px))"
                                }
                                aria-label="Conversations"
                            />
                        </StarContext>
                    </Box>
                    <Paper
                        variant="outlined"
                        sx={{ ...paneSize, flex: "none", overflow: "hidden" }}
                    >
                        <ReadingPane
                            server={server}
                            thread={open ? threadOf(open) : null}
                            version={version}
                            onAction={paneAction}
                        />
                    </Paper>
                </Stack>
            </Stack>

            <Snackbar
                open={!!toast}
                autoHideDuration={6000}
                onClose={() => setToast(null)}
                message={toast?.text}
                action={
                    toast?.undo && (
                        <Button color="inherit" size="small" onClick={toast.undo}>
                            Undo
                        </Button>
                    )
                }
            />
        </Box>
    );
}
`;export{e as default};