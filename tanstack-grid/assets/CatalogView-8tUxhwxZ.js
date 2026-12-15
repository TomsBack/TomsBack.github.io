var e=`import FilterListIcon from "@mui/icons-material/FilterList";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ViewListIcon from "@mui/icons-material/ViewList";
import ViewModuleIcon from "@mui/icons-material/ViewModule";
import {
    Box,
    Button,
    LinearProgress,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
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

import Grid, {
    lessThan,
    matchRules,
    useGridApiRef,
    type GridCellParams,
    type GridCardRowProps,
    type GridRow,
    type GridState,
    type OnCellEditCommit,
} from "../../../../../index";
import { WAREHOUSES } from "../../data/entities";
import type { AtlasModuleProps } from "../../contract";
import { skuProduct } from "../../data/stock";
import { catalogColumns, statusOf } from "./catalogColumns";
import { PRODUCT_COUNT } from "../../data/entities";
import { LOW_STOCK, loadCatalog, withWarehouseUnits, type CatalogRow } from "./catalogData";
import { PANEL_HEIGHT, StockPanel } from "./StockPanel";
import { catalogText } from "./text";

type View = "list" | "cards";
type Filters = GridState["columnFilters"];
type Selection = GridState["rowSelection"];
const EMPTY: CatalogRow[] = [];
const FEATURES = { quickFilter: true, pagination: false } as const;
const PINNED = { start: ["image", "name"], end: [] };
// Columns in the chooser, off at first: fewer cells per scroll frame.
const HIDDEN = { launched: false, weightKg: false, leadTimeDays: false };
const CARD_FIELDS = {
    title: "name",
    subtitle: "sku",
    fields: ["price", "stockTotal", "status", "category"],
} as const;
const rowId = (r: CatalogRow) => r.id;
const panelHeight = () => PANEL_HEIGHT;
const LOW_FILTER = { id: "stockTotal", value: matchRules(lessThan("stockTotal", LOW_STOCK)) };
const round2 = (v: number) => Math.round(v * 100) / 100;

const viewStyles = (t: Theme) => ({
    "& .catalog-out": { color: t.palette.error.main, fontWeight: 700 },
    "& .catalog-low": { color: t.palette.warning.main, fontWeight: 600 },
    "& .catalog-changed": {
        animation: "catalog-flash 1.2s ease-out 2",
        "@keyframes catalog-flash": {
            from: { backgroundColor: alpha(t.palette.info.main, 0.35) },
            to: { backgroundColor: "transparent" },
        },
    },
});

/** 50,000 products: pictures, list and card views, price edits, stock per warehouse. */
export default function CatalogView({
    workspace,
    params,
    state,
    onStateChange,
    count = PRODUCT_COUNT,
}: AtlasModuleProps & {
    /** Products to load; tests load fewer. */
    readonly count?: number;
}): JSX.Element {
    const text = catalogText(workspace.language);
    const [rows, setRows] = useState<CatalogRow[] | null>(null);
    const [loaded, setLoaded] = useState(0);
    const [view, setView] = useState<View>(state.view === "cards" ? "cards" : "list");
    const [filters, setFilters] = useState<Filters>(() => (state.low === true ? [LOW_FILTER] : []));
    const [panels, setPanels] = useState<ReadonlySet<string>>(() => new Set());
    const [selection, setSelection] = useState<Selection>({});
    const [changed, setChanged] = useState<ReadonlySet<string>>(() => new Set());
    const apiRef = useGridApiRef<CatalogRow>();
    const publishing = useRef(false);
    const rowsRef = useRef<CatalogRow[]>(EMPTY);

    useEffect(() => {
        const abort = new AbortController();
        void loadCatalog(abort.signal, setLoaded, count).then((all) => {
            if (!all) return;
            rowsRef.current = all;
            setRows(all);
        });
        return () => abort.abort();
    }, [count]);

    const low = filters.some((f) => f.id === "stockTotal");
    // The shell may pass a new callback each render: only a changed value reports.
    const report = useRef(onStateChange);
    useLayoutEffect(() => {
        report.current = onStateChange;
    });
    useEffect(() => report.current({ view, low }), [view, low]);

    // Replaces rows in place and hands them to the grid; the data array keeps its identity.
    const replace = useCallback(
        (next: readonly CatalogRow[]) => {
            for (const r of next) rowsRef.current[r.productId] = r;
            apiRef.current?.updateRows(next);
        },
        [apiRef],
    );

    const reorder = useCallback(
        (row: CatalogRow) =>
            workspace.open({ module: "purchasing", params: { productId: row.productId } }),
        [workspace],
    );
    const openSupplier = useCallback(
        (row: CatalogRow) =>
            workspace.open({ module: "purchasing", params: { supplierId: row.supplierId } }),
        [workspace],
    );
    const toggleStock = useCallback(
        (row: CatalogRow) =>
            setPanels((open) => {
                const next = new Set(open);
                if (!next.delete(row.id)) next.add(row.id);
                return next;
            }),
        [],
    );
    const copySku = useCallback(
        (row: CatalogRow) => {
            void navigator.clipboard?.writeText(row.sku);
            workspace.notify({ text: text.skuCopied(row.sku), tone: "success" });
        },
        [workspace, text],
    );
    const setStock = useCallback(
        (row: CatalogRow, warehouseId: number, units: number) => {
            const current = rowsRef.current[row.productId] ?? row;
            replace([withWarehouseUnits(current, warehouseId, units)]);
            publishing.current = true;
            workspace.publish({ type: "stock-changed", sku: row.sku, warehouseId, onHand: units });
            publishing.current = false;
            workspace.notify({
                text: text.stockSaved(row.sku, WAREHOUSES[warehouseId].name),
                tone: "success",
            });
        },
        [replace, workspace, text],
    );

    // Stock changed elsewhere (operations, purchasing): the row takes the new units and flashes.
    useEffect(
        () =>
            workspace.subscribe("stock-changed", (event) => {
                if (publishing.current) return;
                const { onHand } = event;
                const id = skuProduct(event.sku);
                const row = id === null ? undefined : rowsRef.current[id];
                if (onHand !== undefined && row?.sku === event.sku)
                    replace([withWarehouseUnits(row, event.warehouseId, onHand)]);
                setChanged((all) => new Set(all).add(event.sku));
            }),
        [workspace, replace],
    );

    const columns = useMemo(
        () => catalogColumns(text, { reorder, toggleStock, copySku }),
        [text, reorder, toggleStock, copySku],
    );

    const commit = useCallback<OnCellEditCommit<CatalogRow>>(
        ({ rowId: id, columnId, value }) => {
            const current = rowsRef.current[Number(id)];
            if (!current) return;
            const patch =
                columnId === "status" ? { status: statusOf(value) } : { [columnId]: value };
            replace([{ ...current, ...patch }]);
        },
        [replace],
    );

    const selectedIds = useMemo(
        () => Object.keys(selection).filter((id) => selection[id]),
        [selection],
    );
    useEffect(() => {
        if (!rows) return;
        workspace.publish({
            type: "selection",
            module: "catalog",
            entity: "product",
            ids: selectedIds.map(Number),
        });
    }, [selectedIds, rows, workspace]);

    const changePrices = async (factor: number) => {
        const api = apiRef.current;
        if (!api) return;
        const changes = selectedIds.flatMap((id) => {
            const r = rowsRef.current[Number(id)];
            return r ? [{ id, field: "price", value: round2(r.price * factor) }] : [];
        });
        const error = await api.setCellValues(changes);
        workspace.notify(
            error
                ? { text: error, tone: "warning" }
                : { text: text.pricesChanged(changes.length), tone: "success" },
        );
    };

    // \`{ productId }\` opens the product: filters off, its stock open, the row focused.
    const [applied, setApplied] = useState<{
        params: unknown;
        rows: unknown;
        focus: string | null;
    }>({ params: undefined, rows: undefined, focus: null });
    if (applied.params !== params || applied.rows !== rows) {
        const id = params?.productId;
        const key = id !== undefined && rows ? String(id) : null;
        setApplied({ params, rows, focus: key });
        if (params?.view === "cards" || params?.view === "list") setView(params.view);
        if (params?.filter === "low") setFilters([LOW_FILTER]);
        if (key !== null) {
            setFilters([]);
            setPanels(new Set([key]));
            setSelection({ [key]: true });
        }
    }
    useEffect(() => {
        if (applied.focus !== null) apiRef.current?.setCellFocus(applied.focus, "name");
    }, [applied, apiRef]);

    const cellClass = useCallback(
        ({ field, row }: GridCellParams<CatalogRow>) =>
            field === "stockTotal" && changed.has(row.sku) ? "catalog-changed" : undefined,
        [changed],
    );
    const cardProps = useCallback(
        (row: GridRow<CatalogRow>): GridCardRowProps<CatalogRow> => ({
            actions: [
                {
                    id: "reorder",
                    label: text.reorder,
                    disabled: row.original.status === "discontinued",
                    onClick: (r) => reorder(r.original),
                },
                { id: "copy", label: text.copySku, onClick: (r) => copySku(r.original) },
            ],
        }),
        [text, reorder, copySku],
    );
    const renderPanel = useCallback(
        (row: GridRow<CatalogRow>) => (
            <StockPanel
                row={row.original}
                text={text}
                onStock={setStock}
                onReorder={reorder}
                onSupplier={openSupplier}
            />
        ),
        [text, setStock, reorder, openSupplier],
    );

    return (
        <Stack
            sx={(t) => ({
                height: "100%",
                minHeight: 0,
                gap: 1,
                p: { xs: 1, sm: 1.5 },
                ...viewStyles(t),
            })}
        >
            <Stack
                direction="row"
                useFlexGap
                sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}
            >
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={view}
                    onChange={(_, v: View | null) => v && setView(v)}
                    aria-label={text.view}
                >
                    <ToggleButton value="list" sx={{ gap: 0.5 }}>
                        <ViewListIcon fontSize="small" />
                        {text.list}
                    </ToggleButton>
                    <ToggleButton value="cards" sx={{ gap: 0.5 }}>
                        <ViewModuleIcon fontSize="small" />
                        {text.cards}
                    </ToggleButton>
                </ToggleButtonGroup>
                <ToggleButton
                    value="low"
                    size="small"
                    selected={low}
                    onChange={() =>
                        setFilters((all) =>
                            low ? all.filter((f) => f.id !== "stockTotal") : [...all, LOW_FILTER],
                        )
                    }
                    sx={{ gap: 0.5 }}
                >
                    <FilterListIcon fontSize="small" />
                    {text.lowStock}
                </ToggleButton>
                {selectedIds.length > 0 && (
                    <>
                        <Button
                            size="small"
                            startIcon={<TrendingUpIcon />}
                            onClick={() => void changePrices(1.05)}
                        >
                            {text.raise}
                        </Button>
                        <Button
                            size="small"
                            startIcon={<TrendingDownIcon />}
                            onClick={() => void changePrices(0.95)}
                        >
                            {text.lower}
                        </Button>
                        <Button
                            size="small"
                            startIcon={<LocalShippingIcon />}
                            onClick={() =>
                                workspace.open({
                                    module: "purchasing",
                                    params: { productIds: selectedIds.map(Number) },
                                })
                            }
                        >
                            {text.reorderSelected}
                        </Button>
                    </>
                )}
                {!rows && (
                    <Typography variant="body2" sx={{ color: "text.secondary", ml: "auto" }}>
                        {text.products(loaded)}
                    </Typography>
                )}
            </Stack>
            {!rows && (
                <LinearProgress
                    variant="determinate"
                    value={(loaded / count) * 100}
                    aria-label={text.loading}
                />
            )}
            <Box sx={{ flex: 1, minHeight: 0 }}>
                <Grid<CatalogRow>
                    data={rows ?? EMPTY}
                    loading={!rows}
                    columns={columns}
                    getRowId={rowId}
                    locale={text.grid}
                    height="100%"
                    features={FEATURES}
                    rowHeight={48}
                    initialColumnPinning={PINNED}
                    initialColumnVisibility={HIDDEN}
                    columnFilters={filters}
                    onColumnFiltersChange={setFilters}
                    rowSelection={selection}
                    onRowSelectionChange={setSelection}
                    renderDetailPanel={renderPanel}
                    getDetailPanelHeight={panelHeight}
                    detailPanelExpandedRowIds={panels as Set<string>}
                    onDetailPanelExpandedRowIdsChange={setPanels}
                    cardLayout={view === "cards" ? "always" : "auto"}
                    cardFields={CARD_FIELDS}
                    getCardProps={cardProps}
                    getCellClassName={cellClass}
                    onCellEditCommit={commit}
                    apiRef={apiRef}
                    aria-label={text.title}
                />
            </Box>
        </Stack>
    );
}
`;export{e as default};