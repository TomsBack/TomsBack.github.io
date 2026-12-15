var e=`import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import WarehouseIcon from "@mui/icons-material/Warehouse";

import {
    actionsColumn,
    dateColumn,
    GridActionsCellItem,
    numberColumn,
    ratingColumn,
    singleSelectColumn,
    sparklineColumn,
    statusColumn,
    textColumn,
    type GridColumnDef,
} from "../../../../../index";
import { LOW_STOCK, STATUSES, type CatalogRow, type ProductStatus } from "./catalogData";
import { ProductArt } from "./productArt";
import type { CatalogText } from "./text";

export interface CatalogActions {
    readonly reorder: (row: CatalogRow) => void;
    readonly toggleStock: (row: CatalogRow) => void;
    readonly copySku: (row: CatalogRow) => void;
}

const USD: Intl.NumberFormatOptions = { style: "currency", currency: "USD" };
const PERCENT: Intl.NumberFormatOptions = { style: "percent", maximumFractionDigits: 0 };

/** The price check of an edit: at least the cost, at most 10x it, whole cents. */
export function validatePrice(text: CatalogText) {
    return (value: unknown, row: CatalogRow): string | null => {
        const price = Number(value);
        if (typeof value !== "number" || !Number.isFinite(price)) return text.needNumber;
        if (price < row.cost) return text.needMin(text.money(row.cost));
        if (price > row.cost * 10) return text.needMax(text.money(row.cost * 10));
        if (Math.round(price * 100) !== Math.round(price * 1e6) / 1e4) return text.needCents;
        return null;
    };
}

export function catalogColumns(
    text: CatalogText,
    actions: CatalogActions,
): GridColumnDef<CatalogRow>[] {
    const f = text.fields;
    const statusLabels = text.status as Record<string, string>;
    return [
        {
            id: "image",
            header: f.image,
            size: 92,
            enableSorting: false,
            enableColumnFilter: false,
            enableGlobalFilter: false,
            enableResizing: false,
            enableGrouping: false,
            cell: ({ row }) => (
                <ProductArt
                    productId={row.original.productId}
                    category={row.original.category}
                    subcategory={row.original.subcategory}
                    size={row.original.featured ? 40 : 32}
                />
            ),
            meta: { title: f.image },
        },
        textColumn<CatalogRow>("name", { header: f.name, size: 200 }),
        textColumn<CatalogRow>("sku", { header: f.sku, size: 110 }),
        textColumn<CatalogRow>("category", { header: f.category, size: 120 }),
        textColumn<CatalogRow>("subcategory", { header: f.subcategory, size: 130 }),
        singleSelectColumn<CatalogRow>("status", {
            header: f.status,
            size: 140,
            valueOptions: STATUSES.map((value) => ({ value, label: statusLabels[value] })),
            // The chips of statusColumn; the select, filter and export use the labels.
            cell: statusColumn<CatalogRow>("status", {
                colors: { active: "success", seasonal: "info", discontinued: "default" },
                labels: statusLabels,
            }).cell,
            meta: { editable: true },
        }),
        numberColumn<CatalogRow>("price", {
            header: f.price,
            size: 110,
            format: USD,
            meta: { editable: true, validate: validatePrice(text), footer: "avg" },
        }),
        numberColumn<CatalogRow>("cost", { header: f.cost, size: 110, format: USD }),
        numberColumn<CatalogRow>((r) => (r.price - r.cost) / r.price, {
            id: "margin",
            header: f.margin,
            size: 100,
            format: PERCENT,
        }),
        numberColumn<CatalogRow>("stockTotal", {
            header: f.stockTotal,
            size: 120,
            meta: {
                footer: "sum",
                cellClassRules: {
                    "catalog-out": (p) => p.value === 0,
                    "catalog-low": (p) =>
                        (p.value as number) > 0 && (p.value as number) < LOW_STOCK,
                },
            },
        }),
        sparklineColumn<CatalogRow>("sales", { header: f.sales, variant: "bar", width: 96 }),
        ratingColumn<CatalogRow>("rating", { header: f.rating, size: 130 }),
        textColumn<CatalogRow>("supplierName", { header: f.supplierName, size: 160 }),
        numberColumn<CatalogRow>("leadTimeDays", { header: f.leadTimeDays, size: 150 }),
        dateColumn<CatalogRow>("launched", { header: f.launched, size: 120 }),
        numberColumn<CatalogRow>("weightKg", { header: f.weightKg, size: 120 }),
        actionsColumn<CatalogRow>({
            header: f.actions,
            size: 112,
            getActions: ({ row }) => [
                <GridActionsCellItem
                    key="stock"
                    label={text.stock}
                    icon={<WarehouseIcon fontSize="small" />}
                    onClick={() => actions.toggleStock(row)}
                />,
                <GridActionsCellItem
                    key="reorder"
                    label={text.reorder}
                    icon={<LocalShippingIcon fontSize="small" />}
                    disabled={row.status === "discontinued"}
                    disabledReason={statusLabels.discontinued}
                    onClick={() => actions.reorder(row)}
                />,
                <GridActionsCellItem
                    key="copy"
                    label={text.copySku}
                    icon={<ContentCopyIcon fontSize="small" />}
                    showInMenu
                    onClick={() => actions.copySku(row)}
                />,
            ],
        }),
    ];
}

export const statusOf = (value: unknown): ProductStatus =>
    STATUSES.includes(value as ProductStatus) ? (value as ProductStatus) : "active";
`;export{e as default};