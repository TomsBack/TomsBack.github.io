var e=`import AddShoppingCartOutlined from "@mui/icons-material/AddShoppingCartOutlined";
import { Box, Button, Chip, LinearProgress, Stack } from "@mui/material";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type JSX } from "react";

import {
    csCZ,
    currencyColumn,
    enUS,
    Grid,
    numberColumn,
    sparklineColumn,
    statusColumn,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type GridState,
    type OnCellEditCommit,
} from "../../../../../index";
import { product, supplier } from "../../data/entities";
import type { ReorderBook } from "./reorderBook";
import type { StockLine, Urgency } from "../../data/stock";
import type { PurchasingText } from "./text";

const URGENCY_COLORS: Record<Urgency, string> = {
    critical: "error",
    low: "warning",
    ok: "success",
};
const FEATURES = { grouping: true, quickFilter: true, sidePanel: true, pagination: false } as const;
const PRODUCT_FEATURES = { quickFilter: false, pagination: false } as const;
const PINNING = { start: ["sku"], end: [] };
const stockRowId = (line: StockLine) => line.id;

function reorderColumns(t: PurchasingText, tag: string): GridColumnDef<StockLine>[] {
    const urgencyColors = Object.fromEntries(
        (Object.keys(URGENCY_COLORS) as Urgency[]).map((u) => [t.urgency[u], URGENCY_COLORS[u]]),
    );
    const days = new Intl.NumberFormat(tag, {
        style: "unit",
        unit: "day",
        unitDisplay: "short",
        maximumFractionDigits: 1,
    });
    return [
        textColumn<StockLine>("sku", { header: t.col.sku, size: 110 }),
        statusColumn<StockLine>((l) => t.urgency[l.urgency], {
            id: "urgency",
            header: t.col.urgency,
            size: 120,
            colors: urgencyColors,
        }),
        textColumn<StockLine>("name", { header: t.col.product, size: 200 }),
        textColumn<StockLine>("category", { header: t.col.category, size: 140 }),
        textColumn<StockLine>("warehouse", { header: t.col.warehouse, size: 120 }),
        textColumn<StockLine>("supplier", { header: t.col.supplier, size: 170 }),
        numberColumn<StockLine>("leadDays", {
            header: t.col.lead,
            size: 110,
            cell: ({ row }) => days.format(row.original.leadDays),
        }),
        numberColumn<StockLine>("onHand", { header: t.col.onHand, size: 100 }),
        numberColumn<StockLine>("onOrder", { header: t.col.onOrder, size: 110 }),
        numberColumn<StockLine>("reorderPoint", { header: t.col.reorderPoint, size: 130 }),
        numberColumn<StockLine>("coverDays", {
            header: t.col.cover,
            size: 100,
            cell: ({ row }) => days.format(row.original.coverDays),
        }),
        numberColumn<StockLine>("suggested", {
            header: t.col.suggested,
            size: 110,
            meta: {
                editable: (line: StockLine) => line.suggested > 0,
                validate: (value) =>
                    typeof value === "number" && value > 0 ? null : t.orders.positive,
                footer: "sum",
            },
        }),
        currencyColumn<StockLine>((l) => l.suggested * l.unitCost, {
            id: "value",
            header: t.col.value,
            size: 130,
            currency: "EUR",
            meta: { footer: "sum" },
        }),
        sparklineColumn<StockLine>("trend", { header: t.col.trend, width: 96 }),
    ];
}

/** What a link narrowed the suggestions to: products in every warehouse, or one supplier's lines. */
export type ReorderScope =
    | { readonly kind: "products"; readonly ids: readonly number[] }
    | { readonly kind: "supplier"; readonly id: number };

const scopeLabel = (t: PurchasingText, scope: ReorderScope): string =>
    scope.kind === "supplier"
        ? supplier(scope.id).name
        : scope.ids.length === 1
          ? t.reorder.stockOf(product(scope.ids[0]).sku)
          : t.reorder.products(scope.ids.length);

/**
 * Every pair under its reorder point, or the lines a link names.
 * Selected lines become draft purchase orders, one per supplier and warehouse.
 */
export function ReorderView({
    book,
    t,
    language,
    scope,
    onScopeClear,
    onCreate,
}: {
    book: ReorderBook;
    t: PurchasingText;
    language: "en" | "cs";
    scope: ReorderScope | null;
    onScopeClear: () => void;
    onCreate: (lines: StockLine[]) => void;
}): JSX.Element {
    useSyncExternalStore(book.subscribe, book.getVersion);
    const { status, progress } = book.state;
    const tag = language === "cs" ? "cs-CZ" : "en-US";
    const columns = useMemo(() => reorderColumns(t, tag), [t, tag]);
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});

    useEffect(() => book.load(), [book]);

    const create = () => {
        const lines = Object.keys(selection)
            .map((id) => {
                const [p, w] = id.split("-").map(Number);
                return book.line(p, w);
            })
            .filter((l) => l.suggested > 0);
        setSelection({});
        if (lines.length > 0) onCreate(lines);
    };
    const count = Object.keys(selection).length;

    return (
        <Stack sx={{ flex: 1, minHeight: 0, gap: 1 }}>
            <Stack direction="row" sx={{ gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                {scope && (
                    <Chip
                        label={scopeLabel(t, scope)}
                        onDelete={onScopeClear}
                        color="primary"
                        variant="outlined"
                    />
                )}
                <Button
                    variant="contained"
                    startIcon={<AddShoppingCartOutlined />}
                    disabled={count === 0}
                    onClick={create}
                    sx={{ ml: "auto" }}
                >
                    {t.reorder.create}
                </Button>
            </Stack>
            {scope && (scope.kind === "products" || status === "ready") ? (
                <ScopeGrid
                    book={book}
                    scope={scope}
                    columns={columns}
                    t={t}
                    language={language}
                    selection={selection}
                    onSelection={setSelection}
                />
            ) : status === "ready" ? (
                <ShortageGrid
                    book={book}
                    columns={columns}
                    t={t}
                    language={language}
                    selection={selection}
                    onSelection={setSelection}
                />
            ) : (
                <Box sx={{ py: 4 }}>
                    <LinearProgress
                        variant="determinate"
                        value={progress * 100}
                        aria-label={t.reorder.scanning}
                    />
                </Box>
            )}
        </Stack>
    );
}

interface GridPartProps {
    book: ReorderBook;
    columns: GridColumnDef<StockLine>[];
    t: PurchasingText;
    language: "en" | "cs";
    selection: GridState["rowSelection"];
    onSelection: (next: GridState["rowSelection"]) => void;
}

function useQuantityCommit(book: ReorderBook): OnCellEditCommit<StockLine> {
    return useCallback(
        ({ rowId, columnId, value }) => {
            if (columnId === "suggested" && typeof value === "number")
                book.setQuantity(rowId, value);
        },
        [book],
    );
}

function ShortageGrid({ book, columns, t, language, selection, onSelection }: GridPartProps) {
    const apiRef = useGridApiRef<StockLine>();
    // The grid takes the lines once; received stock and orders arrive through updateRows.
    const [data] = useState(() => book.snapshot());
    const commit = useQuantityCommit(book);
    useEffect(() => {
        const api = apiRef.current;
        return api ? book.attach(api) : undefined;
    }, [apiRef, book]);
    return (
        <Grid<StockLine>
            data={data}
            columns={columns}
            getRowId={stockRowId}
            apiRef={apiRef}
            locale={language === "cs" ? csCZ : enUS}
            localeText={{ noRows: t.reorder.noRows }}
            aria-label={t.grid.reorder}
            features={FEATURES}
            height="100%"
            density="compact"
            initialColumnPinning={PINNING}
            initialSorting={[{ id: "coverDays", desc: false }]}
            rowSelection={selection}
            onRowSelectionChange={onSelection}
            onCellEditCommit={commit}
            cardLayout={480}
        />
    );
}

function ScopeGrid({
    book,
    scope,
    columns,
    t,
    language,
    selection,
    onSelection,
}: GridPartProps & { scope: ReorderScope }) {
    const version = useSyncExternalStore(book.subscribe, book.getVersion);
    const data = useMemo(
        () =>
            scope.kind === "products"
                ? scope.ids.flatMap((id) => book.productLines(id))
                : book.supplierLines(scope.id),
        // The book is mutable; its version says when the lines changed.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [book, scope, version],
    );
    const commit = useQuantityCommit(book);
    return (
        <Grid<StockLine>
            data={data}
            columns={columns}
            getRowId={stockRowId}
            locale={language === "cs" ? csCZ : enUS}
            localeText={{ noRows: t.reorder.noRows }}
            aria-label={scopeLabel(t, scope)}
            features={PRODUCT_FEATURES}
            height="100%"
            density="compact"
            initialColumnPinning={PINNING}
            rowSelection={selection}
            onRowSelectionChange={onSelection}
            onCellEditCommit={commit}
            cardLayout={480}
        />
    );
}
`;export{e as default};