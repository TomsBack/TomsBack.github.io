var e=`import MoreVertIcon from "@mui/icons-material/MoreVert";
import { createContext, memo, use, type JSX } from "react";

import {
    currencyColumn,
    dateColumn,
    numberColumn,
    statusColumn,
    textColumn,
    type ConditionalFormatRule,
    type GridColumnDef,
} from "../../../index";
import { CATEGORIES, LOW_STOCK, type Product, STATUSES, SWATCHES, thumbnail } from "./catalog";

/** Opens the row actions menu for a product at an element. */
export const RowMenuContext = createContext<(id: string, anchor: HTMLElement) => void>(() => {});

const NameCell = memo(function NameCell({ product }: { product: Product }): JSX.Element {
    const variant = !!product.parentId;
    return (
        <span className="inv-name">
            {variant ? (
                <span className="inv-swatch" style={{ background: SWATCHES[product.color] }} />
            ) : (
                <img
                    className="inv-thumb"
                    src={thumbnail(product.category, product.color)}
                    alt=""
                    width={32}
                    height={32}
                />
            )}
            <span className="tg-cell-text">{product.name}</span>
        </span>
    );
});

const RowMenuButton = memo(function RowMenuButton({ id }: { id: string }): JSX.Element {
    const open = use(RowMenuContext);
    return (
        // A plain button: an MUI IconButton per row doubles the cost of rows that scroll in.
        <button
            type="button"
            className="inv-row-menu"
            tabIndex={-1}
            aria-label="Row actions"
            onClick={(e) => {
                e.stopPropagation();
                open(id, e.currentTarget);
            }}
        >
            <MoreVertIcon fontSize="small" />
        </button>
    );
});

const required = (value: unknown) => (String(value ?? "").trim() ? null : "Name is required");
const validPrice = (value: unknown) =>
    typeof value !== "number" || !(value > 0)
        ? "Price must be above 0"
        : value > 100_000
          ? "Price must be at most $100,000"
          : null;
const validStock = (value: unknown) =>
    typeof value !== "number" || !Number.isInteger(value) || value < 0
        ? "Stock must be a whole number, 0 or more"
        : value > 1_000_000
          ? "Stock must be at most 1,000,000"
          : null;

const leaf = (p: Product) => !p.variants;
const topLevel = (p: Product) => !p.parentId;

export const columns: GridColumnDef<Product>[] = [
    textColumn<Product>("name", {
        header: "Product",
        size: 300,
        minSize: 220,
        flex: 1,
        cell: (info) => <NameCell product={info.row.original} />,
        meta: { editable: true, validate: required },
    }),
    textColumn<Product>("sku", { header: "SKU", size: 105 }),
    textColumn<Product>("category", {
        size: 110,
        meta: { editable: topLevel, editor: "select", editorOptions: CATEGORIES },
    }),
    statusColumn<Product>("status", {
        size: 105,
        colors: { Active: "success", Draft: "info", Archived: "default" },
        meta: { editable: topLevel, editor: "select", editorOptions: STATUSES },
    }),
    currencyColumn<Product>("price", {
        size: 100,
        meta: { editable: leaf, validate: validPrice },
    }),
    numberColumn<Product>("stock", {
        size: 90,
        meta: { editable: leaf, validate: validStock },
    }),
    dateColumn<Product>("updated", { size: 120, locale: "en-US" }),
    {
        id: "actions",
        header: "",
        size: 52,
        enableSorting: false,
        enableColumnFilter: false,
        enableGlobalFilter: false,
        enableHiding: false,
        enableResizing: false,
        cell: (info) => <RowMenuButton id={info.row.id} />,
        meta: { title: "Row actions" },
    },
];

/** Out of stock and low stock, on the stock cell. */
export const formats: ConditionalFormatRule<Product>[] = [
    { columns: ["stock"], when: (v) => v === 0, className: "inv-out" },
    {
        columns: ["stock"],
        when: (v) => typeof v === "number" && v > 0 && v <= LOW_STOCK,
        className: "inv-low",
    },
];
`;export{e as default};