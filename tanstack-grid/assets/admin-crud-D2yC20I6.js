var e=`import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import PersonAddIcon from "@mui/icons-material/PersonAddAlt";
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Snackbar,
    TextField,
} from "@mui/material";
import {
    createContext,
    use,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type JSX,
} from "react";

import {
    createServerDataSource,
    Grid,
    useGridApiRef,
    type GridRow,
    type GridRowModesModel,
    type GridState,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { integer } from "../../data/d3-random";
import {
    ACTORS,
    assignableRoles,
    assignableTeams,
    canChange,
    canCreate,
    type Actor,
} from "./permissions";
import { deleteView, loadViews, saveView, viewOf, type SavedView } from "./savedViews";
import {
    hrefWithView,
    onlySearchDiffers,
    PAGE_SIZES,
    readUrlView,
    VIEW_KEYS,
    DEFAULT_VIEW,
} from "./urlView";
import { DeleteContext, DRAFT_PREFIX, isDraft, userColumns } from "./userColumns";
import { UserDialog } from "./userDialog";
import { UsersServer, type FailureMode, type User, type UserInput } from "./usersServer";

const server = new UsersServer();

/** Called when a save created a user: the toast names them. */
let onCreated: (user: User) => void = () => {};

const source = createServerDataSource<User>({
    getRowId: (u) => u.id,
    getRows: ({ start, end, query }, { signal }) => server.list(start, end, query, signal),
    getFacets: (columnId, { search, signal }) => server.facets(columnId, search, signal),
    // A draft row saves as a create; every other row as an edit.
    updateRows: async (updates, { signal }) => {
        for (const u of updates.filter((u) => isDraft(u.rowId))) {
            const created = await server.create({ ...u.row, ...u.values } as UserInput, signal);
            // The new user may land on any page: the refetch after this save skips the cache.
            source.invalidate?.();
            onCreated(created);
        }
        const edits = updates.filter((u) => !isDraft(u.rowId));
        if (edits.length)
            await server.update(
                edits.map((u) => ({ id: u.rowId, values: u.values as Partial<UserInput> })),
                signal,
            );
    },
});

const LATENCIES = [
    { value: 0, label: "0 ms" },
    { value: 250, label: "250 ms" },
    { value: 1000, label: "1 s" },
];
const FAILURES: { value: FailureMode; label: string }[] = [
    { value: "off", label: "Off" },
    { value: "next", label: "Next request" },
    { value: "rate", label: "25%" },
];
const FEATURES = { quickFilter: true } as const;
const EDITING = { optimistic: false } as const;

interface Toast {
    message: string;
    undo?: () => void;
}

/** What the toolbar buttons need; the toolbar element itself never changes. */
const ToolbarContext = createContext<{
    actor: Actor;
    selected: number;
    openDialog: () => void;
    addRow: () => void;
    deleteSelected: () => void;
} | null>(null);

function ToolbarActions(): JSX.Element | null {
    const ctx = use(ToolbarContext);
    if (!ctx) return null;
    const creating = canCreate(ctx.actor);
    return (
        <>
            <Button
                size="small"
                startIcon={<PersonAddIcon />}
                disabled={!creating}
                onClick={ctx.openDialog}
            >
                New user
            </Button>
            <Button size="small" startIcon={<AddIcon />} disabled={!creating} onClick={ctx.addRow}>
                Add row
            </Button>
            <Button
                size="small"
                color="error"
                startIcon={<DeleteOutlineIcon />}
                disabled={ctx.selected === 0}
                onClick={ctx.deleteSelected}
            >
                {ctx.selected ? \`Delete \${integer.format(ctx.selected)}\` : "Delete"}
            </Button>
        </>
    );
}
const TOOLBAR = { toolbar: { startContent: <ToolbarActions /> } };

const cancelled = (mode: GridRowModesModel[string] | undefined) =>
    mode?.mode === "view" && !!mode.ignoreModifications;

const userCount = (n: number) => (n === 1 ? "1 user" : \`\${integer.format(n)} users\`);

export default function AdminCrudDemo(): JSX.Element {
    const api = useGridApiRef<User>();
    const [actor, setActor] = useState<Actor>(ACTORS[0]);
    const columns = useMemo(() => userColumns(actor), [actor]);
    const isRowSelectable = useCallback(
        (row: GridRow<User>) => canChange(actor, row.original),
        [actor],
    );
    const [initialView] = useState(() => readUrlView(globalThis.location.search));
    const [dialog, setDialog] = useState(false);
    const [toast, setToast] = useState<Toast | null>(null);
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    const [views, setViews] = useState<SavedView[]>(() => loadViews(actor.id));
    const [viewName, setViewName] = useState("");
    const [naming, setNaming] = useState<string | null>(null);
    const stats = useSyncExternalStore(server.subscribe, server.getSnapshot);
    const draftSeq = useRef(0);
    const viewNameRef = useRef<HTMLInputElement>(null);
    const selected = Object.keys(selection).length;

    useEffect(() => {
        onCreated = (user) => setToast({ message: \`User created: \${user.name}\` });
        return () => {
            onCreated = () => {};
        };
    }, []);

    // The view lives in the URL: every change writes it, Back and Forward read it.
    const onStateChange = useCallback(() => {
        const view = api.current?.exportState(VIEW_KEYS);
        if (!view) return;
        const href = hrefWithView(globalThis.location.href, view);
        if (href === globalThis.location.href) return;
        const replace = onlySearchDiffers(readUrlView(globalThis.location.search), view);
        globalThis.history[replace ? "replaceState" : "pushState"](
            globalThis.history.state,
            "",
            href,
        );
    }, [api]);
    useEffect(() => {
        const onPop = () => api.current?.restoreState(readUrlView(globalThis.location.search));
        globalThis.addEventListener("popstate", onPop);
        return () => globalThis.removeEventListener("popstate", onPop);
    }, [api]);

    const remove = useCallback(
        async (users: readonly User[]) => {
            const grid = api.current;
            if (!grid || users.length === 0) return;
            const ids = users.map((u) => u.id);
            const label = users.length === 1 ? users[0].name : userCount(users.length);
            // Optimistic: the rows go now; the server's answer decides.
            grid.updateRows(ids.map((id) => ({ id, _action: "delete" as const })));
            grid.table.setRowSelection((s) => {
                const next = { ...s };
                for (const id of ids) delete next[id];
                return next;
            });
            try {
                const removed = await server.remove(ids);
                setToast({
                    message: \`Deleted: \${label}\`,
                    undo: () => {
                        setToast(null);
                        server.restore(removed).then(
                            () => {
                                source.refresh();
                                setToast({ message: \`Restored: \${label}\` });
                            },
                            (err: Error) => setToast({ message: \`Restore failed: \${err.message}\` }),
                        );
                    },
                });
            } catch (err) {
                setToast({ message: \`Delete failed: \${(err as Error).message}\` });
            }
            // Success fills the page from the server; failure brings the rows back.
            source.refresh();
        },
        [api],
    );
    const removeOne = useCallback((user: User) => void remove([user]), [remove]);

    const addRow = useCallback(() => {
        const grid = api.current;
        if (!grid) return;
        const id = \`\${DRAFT_PREFIX}\${++draftSeq.current}\`;
        const roles = assignableRoles(actor);
        grid.updateRows([
            {
                id,
                name: "",
                email: "",
                role: roles[roles.length - 1],
                team: assignableTeams(actor)[0],
                status: "Invited",
                lastLogin: null,
                created: new Date(),
            },
        ]);
        grid.startRowEditMode({ id, fieldToFocus: "name" });
    }, [api, actor]);

    // A cancelled draft goes; a saved one is replaced by the server's answer, real id and all.
    const onRowModesModelChange = useCallback(
        (model: GridRowModesModel) => {
            const grid = api.current;
            if (!grid) return;
            const gone = grid.table
                .getRowModel()
                .rows.filter((r) => isDraft(r.id) && cancelled(model[r.id]));
            if (gone.length)
                grid.updateRows(gone.map((r) => ({ id: r.id, _action: "delete" as const })));
        },
        [api],
    );

    const createFromDialog = useCallback(async (input: UserInput) => {
        const user = await server.create(input);
        setDialog(false);
        setToast({ message: \`User created: \${user.name}\` });
        source.refresh();
    }, []);

    const switchActor = (id: string) => {
        const next = ACTORS.find((a) => a.id === id)!;
        setActor(next);
        setViews(loadViews(next.id));
        setViewName("");
        api.current?.table.setRowSelection({});
    };
    const applyView = (name: string) => {
        setViewName(name);
        const saved = views.find((v) => v.name === name);
        api.current?.restoreState(saved ? viewOf(saved) : DEFAULT_VIEW);
    };

    const toolbar = useMemo(
        () => ({
            actor,
            selected,
            openDialog: () => setDialog(true),
            addRow,
            deleteSelected: () => {
                const grid = api.current;
                if (!grid) return;
                const ids = new Set(Object.keys(selection));
                const users = grid.table
                    .getRowModel()
                    .rows.filter((r) => ids.has(r.id))
                    .map((r) => r.original);
                void remove(users);
            },
        }),
        [actor, selected, addRow, api, selection, remove],
    );

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Signed in as"
                    value={actor.id}
                    options={ACTORS.map((a) => ({ value: a.id, label: a.label }))}
                    onChange={switchActor}
                />
                <Choices
                    label="Latency"
                    value={stats.latencyMs}
                    options={LATENCIES}
                    onChange={(ms) => server.setLatency(ms)}
                />
                <Choices
                    label="Failures"
                    value={stats.failure}
                    options={FAILURES}
                    onChange={(mode) => server.setFailure(mode)}
                />
                <ValueRow label="Requests" value={integer.format(stats.requests)} />
            </ControlBar>
            <ControlBar>
                <TextField
                    select
                    size="small"
                    label="Saved view"
                    value={viewName}
                    onChange={(e) => applyView(e.target.value)}
                    sx={{ minWidth: 180 }}
                    slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                >
                    <MenuItem value="">Default</MenuItem>
                    {views.map((v) => (
                        <MenuItem key={v.name} value={v.name}>
                            {v.name}
                        </MenuItem>
                    ))}
                </TextField>
                <Button size="small" onClick={() => setNaming(viewName)}>
                    Save view
                </Button>
                <Button
                    size="small"
                    disabled={!viewName}
                    onClick={() => {
                        setViews(deleteView(actor.id, viewName));
                        setViewName("");
                    }}
                >
                    Delete view
                </Button>
            </ControlBar>
            <ToolbarContext value={toolbar}>
                <DeleteContext value={removeOne}>
                    <Grid<User>
                        dataSource={source}
                        columns={columns}
                        apiRef={api}
                        aria-label="Users"
                        editMode="row"
                        editing={EDITING}
                        features={FEATURES}
                        initialState={initialView}
                        onStateChange={onStateChange}
                        isRowSelectable={isRowSelectable}
                        onRowSelectionChange={setSelection}
                        onRowModesModelChange={onRowModesModelChange}
                        rowsPerPageOptions={PAGE_SIZES}
                        slotProps={TOOLBAR}
                        height={560}
                    />
                </DeleteContext>
            </ToolbarContext>
            {dialog && (
                <UserDialog
                    actor={actor}
                    onSave={createFromDialog}
                    onClose={() => setDialog(false)}
                />
            )}
            {naming !== null && (
                <Dialog
                    open
                    onClose={() => setNaming(null)}
                    maxWidth="xs"
                    fullWidth
                    slotProps={{ transition: { onEntered: () => viewNameRef.current?.focus() } }}
                >
                    <DialogTitle>Save view</DialogTitle>
                    <DialogContent>
                        <TextField
                            label="Name"
                            value={naming}
                            onChange={(e) => setNaming(e.target.value)}
                            inputRef={viewNameRef}
                            fullWidth
                            sx={{ mt: 1 }}
                        />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setNaming(null)}>Cancel</Button>
                        <Button
                            variant="contained"
                            disabled={!naming.trim()}
                            onClick={() => {
                                const name = naming.trim();
                                const view = api.current?.exportState(VIEW_KEYS) ?? DEFAULT_VIEW;
                                setViews(saveView(actor.id, name, view));
                                setViewName(name);
                                setNaming(null);
                            }}
                        >
                            Save
                        </Button>
                    </DialogActions>
                </Dialog>
            )}
            <Snackbar
                open={toast !== null}
                message={toast?.message}
                autoHideDuration={toast?.undo ? 8000 : 4000}
                onClose={(_, reason) => reason !== "clickaway" && setToast(null)}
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