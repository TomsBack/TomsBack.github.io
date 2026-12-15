var e=`import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { Box, IconButton, Snackbar } from "@mui/material";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";

import {
    Grid,
    numberColumn,
    textColumn,
    type GridCardFields,
    type GridCellParams,
    type GridColumnDef,
    type GridRow,
    type GridRowHeightParams,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { makeProducts, type Product } from "./catalogData";
import { createCatalogSource } from "./catalogServer";
import { ProductImage } from "./productImage";
import { QuickView } from "./quickView";
import "./catalog.css";

type View = "table" | "cards";
type Rows = "detailed" | "compact";

const VIEWS = [
    { value: "table", label: "Table" },
    { value: "cards", label: "Cards" },
] as const;
const ROWS = [
    { value: "detailed", label: "Detailed" },
    { value: "compact", label: "Compact" },
] as const;
const LATENCIES = [
    { value: 100, label: "100 ms" },
    { value: 400, label: "400 ms" },
    { value: 1500, label: "1.5 s" },
] as const;

const PRODUCT_COUNT = 50_000;
const count = new Intl.NumberFormat("en-US");

/** Px a detailed row takes: its picture, or its text lines, whichever is taller. */
const estimate = (p: Product) => {
    const picture = p.shape === "portrait" ? 108 : p.shape === "landscape" ? 64 : 80;
    const lines = Math.ceil(p.description.length / 52);
    return Math.max(picture, 44 + lines * 20) + 16;
};

// Detailed rows follow their content, measured; compact rows get their height from the data.
const detailedHeight = () => "auto" as const;
const detailedEstimate = ({ model }: GridRowHeightParams<Product>) => estimate(model);
const compactHeight = ({ model }: GridRowHeightParams<Product>) =>
    model.description.length > 60 ? 72 : 56;
const detailedSpacing = () => ({ top: 2, bottom: 2 });

const stockCell = (stock: number) =>
    stock === 0 ? (
        <span className="pc-stock pc-stock-out">Out of stock</span>
    ) : stock < 10 ? (
        <span className="pc-stock pc-stock-low">{\`Low: \${stock}\`}</span>
    ) : (
        count.format(stock)
    );

const buildColumns = (rows: Rows, onQuickView: (p: Product) => void): GridColumnDef<Product>[] => {
    const detailed = rows === "detailed";
    return [
        textColumn<Product>("sku", {
            id: "picture",
            header: "Picture",
            size: detailed ? 112 : 64,
            enableSorting: false,
            enableColumnFilter: false,
            cell: (c) => (
                <ProductImage product={c.row.original} size={detailed ? "thumb" : "square"} />
            ),
        }),
        textColumn<Product>("name", {
            header: "Product",
            size: detailed ? 420 : 380,
            cell: (c) => {
                const p = c.row.original;
                return (
                    <div className={detailed ? "pc-product" : "pc-product pc-product-compact"}>
                        <div className="pc-name">{p.name}</div>
                        <div className="pc-meta">{\`\${p.brand} · \${p.sku}\`}</div>
                        <div className="pc-description">{p.description}</div>
                    </div>
                );
            },
        }),
        textColumn<Product>("category", { header: "Category", size: 120 }),
        numberColumn<Product>("price", {
            header: "Price",
            size: 110,
            format: { style: "currency", currency: "USD" },
        }),
        numberColumn<Product>("rating", {
            header: "Rating",
            size: 130,
            cell: (c) =>
                \`★ \${c.row.original.rating.toFixed(1)} (\${count.format(c.row.original.reviews)})\`,
        }),
        numberColumn<Product>("stock", {
            header: "Stock",
            size: 120,
            cell: (c) => stockCell(c.row.original.stock),
        }),
        {
            id: "quickView",
            header: "Quick view",
            size: 110,
            enableSorting: false,
            enableHiding: false,
            cell: (c) => (
                <IconButton
                    size="small"
                    tabIndex={-1}
                    aria-label={\`Quick view: \${c.row.original.name}\`}
                    onClick={() => onQuickView(c.row.original)}
                >
                    <VisibilityOutlinedIcon fontSize="small" />
                </IconButton>
            ),
        },
    ];
};

const CARD_FIELDS: GridCardFields = {
    title: "name",
    subtitle: "category",
    media: "picture",
    fields: ["price", "rating", "stock"],
    height: 148,
};

export default function ProductCatalogDemo(): JSX.Element {
    const [view, setView] = useState<View>("table");
    const [rows, setRows] = useState<Rows>("detailed");
    const [latencyMs, setLatencyMs] = useState(400);
    const [{ source, setLatency }] = useState(() =>
        createCatalogSource(makeProducts(PRODUCT_COUNT)),
    );
    useEffect(() => () => source.dispose?.(), [source]);
    const [quick, setQuick] = useState<Product | null>(null);
    const [cart, setCart] = useState(0);
    const [added, setAdded] = useState<string | null>(null);

    const columns = useMemo(() => buildColumns(rows, setQuick), [rows]);
    const cardProps = useCallback(
        (row: GridRow<Product>) => ({
            title: row.original.name,
            actions: [{ id: "quick", label: "Quick view", onClick: () => setQuick(row.original) }],
        }),
        [],
    );
    const onCellKeyDown = useCallback((params: GridCellParams<Product>, event: KeyboardEvent) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        setQuick(params.row);
    }, []);
    const onCellDoubleClick = useCallback((params: GridCellParams<Product>, event: MouseEvent) => {
        event.preventDefault();
        setQuick(params.row);
    }, []);
    const detailed = rows === "detailed";

    return (
        <Box>
            <ControlBar>
                <Choices label="View" value={view} options={VIEWS} onChange={setView} />
                <Choices
                    label="Rows"
                    value={rows}
                    options={ROWS}
                    onChange={setRows}
                    disabled={view === "cards"}
                />
                <Choices
                    label="Server"
                    value={latencyMs}
                    options={LATENCIES}
                    onChange={(ms) => {
                        setLatency(ms);
                        setLatencyMs(ms);
                    }}
                />
                <ValueRow label="Cart" value={count.format(cart)} />
            </ControlBar>
            <Grid
                dataSource={source}
                columns={columns}
                aria-label="Products"
                height={640}
                features={{ pagination: false, quickFilter: true, groupingZone: false }}
                getRowHeight={detailed ? detailedHeight : compactHeight}
                getEstimatedRowHeight={detailed ? detailedEstimate : undefined}
                getRowSpacing={detailed ? detailedSpacing : undefined}
                initialColumnPinning={{ start: ["picture"], end: ["quickView"] }}
                cardLayout={view === "cards" ? "always" : false}
                cardFields={CARD_FIELDS}
                getCardProps={cardProps}
                onCellKeyDown={onCellKeyDown}
                onCellDoubleClick={onCellDoubleClick}
            />
            <QuickView
                product={quick}
                onClose={() => setQuick(null)}
                onAdd={(p) => {
                    setCart((n) => n + 1);
                    setAdded(p.name);
                    setQuick(null);
                }}
            />
            <Snackbar
                open={added !== null}
                autoHideDuration={2500}
                onClose={() => setAdded(null)}
                message={added && \`Added to cart: \${added}\`}
            />
        </Box>
    );
}
`;export{e as default};