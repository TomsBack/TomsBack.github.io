var e=`import ArchiveIcon from "@mui/icons-material/Archive";
import CategoryIcon from "@mui/icons-material/Category";
import PublishIcon from "@mui/icons-material/Publish";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogTitle,
    FormControlLabel,
    Menu,
    MenuItem,
    Paper,
    Snackbar,
    Stack,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { alpha, createTheme, ThemeProvider, type Theme } from "@mui/material/styles";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import {
    Grid,
    greaterThanOrEqual,
    inSet,
    lessThanOrEqual,
    matchRules,
    useGridApiRef,
    type GridMenuAction,
    type GridNoResultsOverlayProps,
    type GridCellMenuItemId,
    type GridGetContextMenuItems,
    type GridShortcut,
    type GridShortcuts,
    type GridState,
    type GridProcessRowUpdate,
    type GridProcessRowUpdateError,
} from "../../../index";
import { integer, rowsParam } from "../../data/d3-random";
import { type Shortcut, ShortcutHelp } from "../../shell/shortcutHelp";
import {
    applyChanges,
    CATEGORIES,
    type Category,
    DAY,
    findProduct,
    type HistoryEntry,
    LOW_STOCK,
    makeCatalog,
    money,
    type Product,
    serverSave,
    type Status,
} from "./catalog";
import { columns, formats, RowMenuContext } from "./columns";
import { ProductDrawer } from "./productDrawer";

const PRODUCTS = rowsParam(50_000);
const ME = "Ana Novak";
const LOAD_MS = 600;

const FEATURES = {
    pagination: false,
    grouping: false,
    groupingZone: false,
    quickFilter: true,
    commandPalette: true,
} as const;
const CARD_FIELDS = {
    title: "name",
    subtitle: "sku",
    fields: ["category", "status", "price", "stock"],
} as const;
const EDITING = { editToggle: true } as const;
const GRID_HEIGHT = "max(440px, calc(100vh - 330px))";

type ViewId = "all" | "low" | "drafts" | "recent";
interface View {
    id: ViewId;
    label: string;
    state: () => Pick<GridState, "columnFilters" | "sorting" | "expanded">;
}

const VIEWS: View[] = [
    {
        id: "all",
        label: "All products",
        state: () => ({ columnFilters: [], sorting: [], expanded: {} }),
    },
    {
        id: "low",
        label: "Low stock",
        state: () => ({
            columnFilters: [
                { id: "stock", value: matchRules(lessThanOrEqual("stock", LOW_STOCK)) },
            ],
            sorting: [{ id: "stock", desc: false }],
            expanded: true,
        }),
    },
    {
        id: "drafts",
        label: "Drafts",
        state: () => ({
            columnFilters: [{ id: "status", value: inSet(["Draft"]) }],
            sorting: [{ id: "updated", desc: true }],
            expanded: {},
        }),
    },
    {
        id: "recent",
        label: "Recently changed",
        state: () => ({
            columnFilters: [
                {
                    id: "updated",
                    value: matchRules(
                        greaterThanOrEqual("updated", new Date(Date.now() - 7 * DAY)),
                    ),
                },
            ],
            sorting: [{ id: "updated", desc: true }],
            expanded: {},
        }),
    },
];

const SHORTCUTS: Shortcut[] = [
    { keys: "/", action: "Search" },
    { keys: "1 to 4", action: "Views, outside the cells" },
    { keys: "Ctrl+S", action: "Save all, in edit mode" },
    { keys: "Ctrl+Z", action: "Undo" },
    { keys: "Shift+F10", action: "Row menu" },
    { keys: "Ctrl+K", action: "Commands" },
    { keys: "?", action: "Shortcuts" },
];

// A typed key on a cell starts its editor, so these keys run only outside the cells.
const outsideCells = (run: () => void): GridShortcut<Product> => ({
    handler: ({ cell }) => (cell ? false : run()),
    scope: "page",
});

const COLUMN_NAMES: Record<string, string> = {
    name: "Name",
    category: "Category",
    status: "Status",
    price: "Price",
    stock: "Stock",
};

const shown = (columnId: string, value: unknown) =>
    columnId === "price" && typeof value === "number" ? money.format(value) : String(value ?? "");

type BulkAction =
    | { kind: "status"; status: Status; ids: string[] }
    | { kind: "category"; category: Category; ids: string[] };

const bulkTitle = (a: BulkAction) => {
    const n = \`\${integer.format(a.ids.length)} \${a.ids.length === 1 ? "product" : "products"}\`;
    if (a.kind === "category") return \`Move \${n} to \${a.category}\`;
    return \`\${a.status === "Active" ? "Publish" : "Archive"} \${n}\`;
};

const bulkDone = (a: BulkAction) => {
    const n = \`\${integer.format(a.ids.length)} \${a.ids.length === 1 ? "product" : "products"}\`;
    if (a.kind === "category") return \`Moved to \${a.category}: \${n}\`;
    return \`\${a.status === "Active" ? "Published" : "Archived"}: \${n}\`;
};

interface Toast {
    text: string;
    undo?: () => void;
}

function NoProducts({ onClear }: GridNoResultsOverlayProps): JSX.Element {
    return (
        <Stack sx={{ alignItems: "center", gap: 1 }}>
            <Typography color="text.secondary">No matching products</Typography>
            <Button size="small" onClick={onClear}>
                Clear filters
            </Button>
        </Stack>
    );
}
const SLOTS = { noResultsOverlay: NoProducts };

const appTheme = (outer: Theme) =>
    createTheme(outer, {
        palette: {
            primary: { main: outer.palette.mode === "dark" ? "#9fa8da" : "#3949ab" },
        },
        shape: { borderRadius: 10 },
        components: {
            MuiButton: { styleOverrides: { root: { textTransform: "none", fontWeight: 600 } } },
            MuiToggleButton: { styleOverrides: { root: { textTransform: "none" } } },
        },
    });

export default function InventoryDemo(): JSX.Element {
    return (
        <ThemeProvider theme={appTheme}>
            <Inventory />
        </ThemeProvider>
    );
}

function Inventory(): JSX.Element {
    const api = useGridApiRef<Product>();
    const [products, setProducts] = useState<Product[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [serverErrors, setServerErrors] = useState(false);
    const failRef = useRef(false);
    useEffect(() => {
        failRef.current = serverErrors;
    }, [serverErrors]);
    const [attempt, setAttempt] = useState(0);
    // Product id to position; positions never change, edits replace items in place.
    const [index, setIndex] = useState<ReadonlyMap<string, number>>(() => new Map());

    // The catalog arrives from a slow, sometimes failing server.
    useEffect(() => {
        let live = true;
        const timer = setTimeout(() => {
            if (!live) return;
            if (failRef.current) setLoadError("Server unavailable");
            else {
                const catalog = makeCatalog(PRODUCTS, Date.now());
                setIndex(new Map(catalog.map((p, i) => [p.id, i])));
                setProducts(catalog);
            }
        }, LOAD_MS);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [attempt]);
    const reload = () => {
        setProducts(null);
        setLoadError(null);
        setAttempt((a) => a + 1);
    };

    const [view, setView] = useState<ViewId | null>("all");
    const [columnFilters, setColumnFilters] = useState<GridState["columnFilters"]>([]);
    const [sorting, setSorting] = useState<GridState["sorting"]>([]);
    const [expanded, setExpanded] = useState<GridState["expanded"]>({});
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({});
    const pickView = useCallback((id: ViewId) => {
        const v = VIEWS.find((x) => x.id === id)!.state();
        setColumnFilters(v.columnFilters);
        setSorting(v.sorting);
        setExpanded(v.expanded);
        setView(id);
    }, []);

    const [history, setHistory] = useState<ReadonlyMap<string, HistoryEntry[]>>(() => new Map());
    const record = useCallback((ids: readonly string[], what: string) => {
        const at = new Date();
        setHistory((prev) => {
            const next = new Map(prev);
            for (const id of ids) next.set(id, [{ at, what, who: ME }, ...(prev.get(id) ?? [])]);
            return next;
        });
    }, []);

    const [toast, setToast] = useState<Toast | null>(null);
    // One message per batch: a Save all of many cells fails once.
    const onSaveFailed = useCallback<GridProcessRowUpdateError>(
        (_error, { cells }) => {
            const n = \`\${integer.format(cells)} \${cells === 1 ? "change" : "changes"}\`;
            // Grid edit mode keeps failed cells unsaved for the next Save all; single edits roll back.
            const kept = api.current?.isGridEditing();
            setToast({ text: \`Save failed: \${n} \${kept ? "left unsaved" : "rolled back"}\` });
        },
        [api],
    );

    const saveRow = useCallback<GridProcessRowUpdate<Product>>(
        async (newRow, oldRow, { rowId, changes }) => {
            await serverSave(failRef.current);
            const updated = new Date();
            setProducts(
                (prev) =>
                    prev &&
                    applyChanges(prev, index, [rowId], (p) => ({ ...p, ...changes, updated })),
            );
            const before: Partial<Record<string, unknown>> = { ...oldRow };
            record(
                [rowId.split(".")[0]],
                Object.keys(changes)
                    .map(
                        (id) =>
                            \`\${COLUMN_NAMES[id] ?? id} \${shown(id, before[id])} to \${shown(id, changes[id])}\`,
                    )
                    .join(", "),
            );
            return { ...newRow, updated };
        },
        [index, record],
    );

    // Bulk actions: confirmed, then applied at once with an Undo in the message.
    const [confirm, setConfirm] = useState<BulkAction | null>(null);
    const selectedProducts = useMemo(() => {
        const ids = new Set<string>();
        for (const id of Object.keys(rowSelection)) if (rowSelection[id]) ids.add(id.split(".")[0]);
        return [...ids];
    }, [rowSelection]);
    const runBulk = useCallback(
        (action: BulkAction) => {
            if (!products) return;
            const before = new Map(action.ids.map((id) => [id, products[index.get(id)!]]));
            const at = new Date();
            setProducts(
                (prev) =>
                    prev &&
                    applyChanges(prev, index, action.ids, (p) =>
                        action.kind === "status"
                            ? { ...p, status: action.status, updated: at }
                            : { ...p, category: action.category, updated: at },
                    ),
            );
            const label =
                action.kind === "status"
                    ? \`Status to \${action.status}\`
                    : \`Category to \${action.category}\`;
            record(action.ids, label);
            setToast({
                text: bulkDone(action),
                undo: () => {
                    setProducts((prev) => {
                        if (!prev) return prev;
                        const next = prev.slice();
                        for (const [id, p] of before) next[index.get(id)!] = p;
                        return next;
                    });
                    record(action.ids, \`Undone: \${label.toLowerCase()}\`);
                    setToast({ text: "Undone" });
                },
            });
            setRowSelection({});
        },
        [products, index, record],
    );

    const [categoryAnchor, setCategoryAnchor] = useState<HTMLElement | null>(null);
    const [rowMenu, setRowMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
    const openRowMenu = useCallback(
        (id: string, anchor: HTMLElement) => setRowMenu({ id, anchor }),
        [],
    );
    const [detailId, setDetailId] = useState<string | null>(null);
    const detail = useMemo(
        () => (products && detailId ? (findProduct(products, index, detailId) ?? null) : null),
        [products, index, detailId],
    );

    const rowActions = useCallback(
        (id: string): GridMenuAction<GridCellMenuItemId>[] => {
            const product = products ? findProduct(products, index, id.split(".")[0]) : undefined;
            const ids = [id.split(".")[0]];
            const out: GridMenuAction<GridCellMenuItemId>[] = [
                { id: "details", label: "Details", onClick: () => setDetailId(ids[0]) },
            ];
            if (product && product.status !== "Active")
                out.push({
                    id: "publish",
                    label: "Publish",
                    onClick: () => setConfirm({ kind: "status", status: "Active", ids }),
                });
            if (product && product.status !== "Archived")
                out.push({
                    id: "archive",
                    label: "Archive",
                    onClick: () => setConfirm({ kind: "status", status: "Archived", ids }),
                });
            return out;
        },
        [products, index],
    );
    const getContextMenuItems = useCallback<GridGetContextMenuItems<Product>>(
        ({ row }, defaults) => [...rowActions(row.id), "divider", ...defaults],
        [rowActions],
    );

    const [helpOpen, setHelpOpen] = useState(false);
    const shortcuts: GridShortcuts<Product> = {
        "/": () => void api.current?.focusQuickFilter(),
        "?": outsideCells(() => setHelpOpen((o) => !o)),
    };
    for (let i = 0; i < VIEWS.length && i < 4; i++)
        shortcuts[String(i + 1)] = outsideCells(() => pickView(VIEWS[i].id));

    const lowCount = useMemo(() => {
        let low = 0;
        let out = 0;
        for (const p of products ?? []) {
            for (const x of p.variants ?? [p]) {
                if (x.stock === 0) out++;
                else if (x.stock <= LOW_STOCK) low++;
            }
        }
        return { low, out };
    }, [products]);

    const colors = (theme: Theme) => ({
        "& .inv-name": { display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 },
        "& .inv-thumb": { borderRadius: 1, flex: "none" },
        "& .inv-row-menu": {
            border: 0,
            background: "none",
            p: 0.5,
            borderRadius: "50%",
            cursor: "pointer",
            display: "flex",
            color: theme.palette.action.active,
            "&:hover": { backgroundColor: theme.palette.action.hover },
        },
        "& .inv-swatch": {
            width: 14,
            height: 14,
            borderRadius: "50%",
            flex: "none",
            ml: 1,
            mr: 1,
            border: 1,
            borderColor: "divider",
        },
        "& td.inv-out": {
            color: theme.palette.error.main,
            fontWeight: 700,
            backgroundColor: alpha(theme.palette.error.main, 0.12),
        },
        "& td.inv-low": {
            color: theme.palette.warning.dark,
            fontWeight: 600,
            backgroundColor: alpha(theme.palette.warning.main, 0.14),
        },
    });

    const selected = selectedProducts.length;
    return (
        <Box sx={colors}>
            <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
                <Stack
                    direction="row"
                    useFlexGap
                    sx={{ alignItems: "center", gap: 1.5, flexWrap: "wrap" }}
                >
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={view}
                        onChange={(_, id: ViewId | null) => id && pickView(id)}
                        aria-label="Views"
                    >
                        {VIEWS.map((v) => (
                            <ToggleButton key={v.id} value={v.id}>
                                {v.label}
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>
                    <Box sx={{ flex: 1 }} />
                    <Button size="small" startIcon={<RefreshIcon />} onClick={reload}>
                        Reload
                    </Button>
                    <ShortcutHelp
                        shortcuts={SHORTCUTS}
                        open={helpOpen}
                        onOpenChange={setHelpOpen}
                    />
                </Stack>
            </Paper>

            <Box
                sx={{ minHeight: 44, mb: 1, display: "flex", alignItems: "center", gap: 1 }}
                role="toolbar"
                aria-label="Selected products"
            >
                {selected > 0 ? (
                    <>
                        <Typography variant="body2" sx={{ mr: 1 }}>
                            <output aria-label="Selected">{integer.format(selected)}</output>{" "}
                            selected
                        </Typography>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<CategoryIcon />}
                            onClick={(e) => setCategoryAnchor(e.currentTarget)}
                        >
                            Category
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<PublishIcon />}
                            onClick={() =>
                                setConfirm({
                                    kind: "status",
                                    status: "Active",
                                    ids: selectedProducts,
                                })
                            }
                        >
                            Publish
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            color="warning"
                            startIcon={<ArchiveIcon />}
                            onClick={() =>
                                setConfirm({
                                    kind: "status",
                                    status: "Archived",
                                    ids: selectedProducts,
                                })
                            }
                        >
                            Archive
                        </Button>
                        <Button size="small" onClick={() => setRowSelection({})}>
                            Clear selection
                        </Button>
                    </>
                ) : (
                    <Typography variant="body2" color="text.secondary">
                        No products selected
                    </Typography>
                )}
                <Box sx={{ flex: 1 }} />
                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                    Low{" "}
                    <Box
                        component="output"
                        aria-label="Low stock"
                        sx={{ color: "warning.main", fontWeight: 600 }}
                    >
                        {integer.format(lowCount.low)}
                    </Box>
                    {" · "}Out{" "}
                    <Box
                        component="output"
                        aria-label="Out of stock"
                        sx={{ color: "error.main", fontWeight: 600 }}
                    >
                        {integer.format(lowCount.out)}
                    </Box>
                </Typography>
                <FormControlLabel
                    control={
                        <Switch
                            size="small"
                            checked={serverErrors}
                            onChange={(_, on) => setServerErrors(on)}
                        />
                    }
                    label="Server errors"
                    sx={{ ml: 1 }}
                />
            </Box>
            <Menu
                anchorEl={categoryAnchor}
                open={!!categoryAnchor}
                onClose={() => setCategoryAnchor(null)}
            >
                {CATEGORIES.map((c) => (
                    <MenuItem
                        key={c}
                        onClick={() => {
                            setCategoryAnchor(null);
                            setConfirm({ kind: "category", category: c, ids: selectedProducts });
                        }}
                    >
                        {c}
                    </MenuItem>
                ))}
            </Menu>

            {loadError && (
                <Alert
                    severity="error"
                    sx={{ mb: 1.5 }}
                    action={
                        <Button color="inherit" size="small" onClick={reload}>
                            Retry
                        </Button>
                    }
                >
                    Catalog failed to load: {loadError}
                </Alert>
            )}

            <RowMenuContext value={openRowMenu}>
                <Grid<Product>
                    apiRef={api}
                    data={products ?? []}
                    loading={!products && !loadError}
                    columns={columns}
                    getRowId={(p) => p.id}
                    getSubRows={(p) => p.variants}
                    cardLayout="auto"
                    cardFields={CARD_FIELDS}
                    plainCells
                    features={FEATURES}
                    editing={EDITING}
                    processRowUpdate={saveRow}
                    onProcessRowUpdateError={onSaveFailed}
                    conditionalFormatting={formats}
                    rowHeight={44}
                    height={GRID_HEIGHT}
                    columnFilters={columnFilters}
                    onColumnFiltersChange={(f) => {
                        setColumnFilters(f);
                        setView(null);
                    }}
                    sorting={sorting}
                    onSortingChange={(s) => {
                        setSorting(s);
                        setView(null);
                    }}
                    expanded={expanded}
                    onExpandedChange={setExpanded}
                    rowSelection={rowSelection}
                    onRowSelectionChange={setRowSelection}
                    getContextMenuItems={getContextMenuItems}
                    shortcuts={shortcuts}
                    slots={SLOTS}
                    aria-label="Products"
                />
            </RowMenuContext>

            <Menu anchorEl={rowMenu?.anchor} open={!!rowMenu} onClose={() => setRowMenu(null)}>
                {rowMenu &&
                    rowActions(rowMenu.id).map((a) => (
                        <MenuItem
                            key={a.id}
                            onClick={() => {
                                setRowMenu(null);
                                a.onClick?.();
                            }}
                        >
                            {a.label}
                        </MenuItem>
                    ))}
            </Menu>

            <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
                <DialogTitle>{confirm && bulkTitle(confirm)}</DialogTitle>
                <DialogActions>
                    <Button onClick={() => setConfirm(null)}>Cancel</Button>
                    <Button
                        variant="contained"
                        color={
                            confirm?.kind === "status" && confirm.status === "Archived"
                                ? "warning"
                                : "primary"
                        }
                        onClick={() => {
                            if (confirm) runBulk(confirm);
                            setConfirm(null);
                        }}
                    >
                        {confirm?.kind === "category"
                            ? "Move"
                            : confirm?.status === "Active"
                              ? "Publish"
                              : "Archive"}
                    </Button>
                </DialogActions>
            </Dialog>

            <ProductDrawer
                product={detail}
                session={(detailId && history.get(detailId)) || NO_HISTORY}
                onClose={() => setDetailId(null)}
            />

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

const NO_HISTORY: HistoryEntry[] = [];
`;export{e as default};