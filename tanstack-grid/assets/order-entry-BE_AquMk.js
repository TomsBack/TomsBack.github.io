var e=`import SaveIcon from "@mui/icons-material/Save";
import {
    Alert,
    Box,
    Button,
    MenuItem,
    Snackbar,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import { useCallback, useMemo, useRef, useState, type JSX } from "react";
import {
    Grid,
    numberColumn,
    rowEditActionsColumn,
    textColumn,
    useGridApiRef,
    type GridCellParams,
    type GridColumnDef,
    type GridEditingOptions,
    type GridProcessRowUpdate,
} from "../../../index";
import { integer, rowsParam } from "../../data/d3-random";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import {
    checkStock,
    type Line,
    makeCatalog,
    makeLines,
    newLine,
    type Product,
    unitOf,
    unitPrice,
} from "./catalog";
import { ProductPicker } from "./productPicker";

const CATALOG_SIZE = 5_000;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const CUSTOMERS = ["Northwind Builders", "Harbor Hardware", "Lakeside Joinery", "Summit Roofing"];

type Entry = "cells" | "lines";
const ENTRIES = [
    { value: "cells", label: "Cells" },
    { value: "lines", label: "Lines" },
] as const;

const EDITING: GridEditingOptions = { tabMoves: "editable", enterMoves: "down" };
const FEATURES = {
    pagination: false,
    sorting: false,
    columnFilters: false,
    grouping: false,
    groupingZone: false,
    columnReorder: false,
    selectionColumn: false,
} as const;

const lineTotal = (l: Line) => (l.qty == null || l.price == null ? null : l.qty * l.price);
const isLine = (l: Line) => l.product !== null;

const qtyCheck = (value: unknown, row: Line) => {
    if (typeof value !== "number") return "Need a quantity";
    if (value <= 0) return "Need more than 0";
    if (!Number.isInteger(value) && (unitOf(row.product, row.unit)?.factor ?? 1) > 1)
        return \`Need whole \${row.unit}\`;
    // Only the warehouse knows the stock: the editor waits for its answer.
    return row.product ? checkStock(row.product, row.unit, value) : null;
};

const makeColumns = (
    catalog: readonly Product[],
    lineMode: boolean,
    fill: (id: string, product: Product) => void,
): GridColumnDef<Line>[] => {
    const columns: GridColumnDef<Line>[] = [
        textColumn<Line>("product", {
            size: 340,
            meta: {
                editable: true,
                // Copy, find and the cell show this text; paste reads a SKU back.
                valueFormatter: (p: Product | null) => (p ? \`\${p.sku} \${p.name}\` : ""),
                valueParser: (text: string) => {
                    const sku = text.trim().split(/\\s+/)[0]?.toUpperCase();
                    const product = catalog.find((p) => p.sku === sku);
                    if (!product) throw new Error("Need a SKU from the catalog");
                    return product;
                },
                renderEditCell: (params) => (
                    <ProductPicker
                        params={params}
                        catalog={catalog}
                        onPick={lineMode ? (p) => fill(params.id, p) : undefined}
                    />
                ),
            },
        }),
        numberColumn<Line>("qty", {
            header: "Qty",
            size: 90,
            locale: "en-US",
            meta: { editable: (l: Line) => isLine(l), validate: qtyCheck },
        }),
        textColumn<Line>("unit", {
            header: "Unit",
            size: 90,
            meta: {
                editable: (l: Line) => isLine(l),
                editor: "select",
                editorOptions: (l: Line) => l.product?.units.map((u) => u.code) ?? [],
            },
        }),
        numberColumn<Line>("price", {
            header: "Unit price",
            size: 120,
            locale: "en-US",
            format: { style: "currency", currency: "USD" },
            meta: {
                editable: (l: Line) => isLine(l),
                validate: (v) => (typeof v === "number" && v >= 0 ? null : "Need 0 or more"),
            },
        }),
        numberColumn<Line>(lineTotal, {
            id: "total",
            header: "Line total",
            size: 130,
            locale: "en-US",
            format: { style: "currency", currency: "USD" },
            meta: { footer: "sum" },
        }),
    ];
    return lineMode ? [...columns, rowEditActionsColumn<Line>()] : columns;
};

/** The saved line: a new product brings its unit, price and a quantity of 1. */
const settleLine = (line: Line, old: Line, changes: Readonly<Record<string, unknown>>): Line => {
    const product = line.product;
    if (!product) return line;
    if ("product" in changes && product.sku !== old.product?.sku && !("unit" in changes)) {
        const unit = product.units[0].code;
        return { ...line, unit, price: unitPrice(product, unit), qty: line.qty ?? 1 };
    }
    if ("unit" in changes && !("price" in changes) && line.unit !== old.unit)
        return { ...line, price: unitPrice(product, line.unit) };
    return line;
};

export default function OrderEntryDemo(): JSX.Element {
    const catalog = useMemo(() => makeCatalog(CATALOG_SIZE), []);
    const [lines, setLines] = useState(() => makeLines(catalog, rowsParam(6)));
    const nextId = useRef(lines.length + 1);
    const [entry, setEntry] = useState<Entry>("cells");
    const [customer, setCustomer] = useState(CUSTOMERS[0]);
    const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
    const [saving, setSaving] = useState(false);
    const api = useGridApiRef<Line>();

    // Line mode keeps the row open: the picked product fills the other fields' drafts.
    const fill = useCallback(
        (id: string, product: Product) => {
            const grid = api.current;
            if (!grid) return;
            const unit = product.units[0].code;
            const set = (field: string, value: unknown) => {
                if (grid.getCellMode(id, field) === "edit")
                    grid.setEditCellValue({ id, field, value });
            };
            set("unit", unit);
            set("price", unitPrice(product, unit));
            set("qty", 1);
        },
        [api],
    );
    const columns = useMemo(
        () => makeColumns(catalog, entry === "lines", fill),
        [catalog, entry, fill],
    );

    const saveLine = useCallback<GridProcessRowUpdate<Line>>((newRow, oldRow, { changes }) => {
        const line = settleLine(newRow, oldRow, changes);
        setLines((all) => {
            const next = all.map((l) => (l.id === line.id ? line : l));
            // The last line stays empty for the next entry.
            if (isLine(next[next.length - 1])) next.push(newLine(++nextId.current));
            return next;
        });
        return line;
    }, []);

    const filled = lines.filter(isLine);
    const total = filled.reduce((sum, l) => sum + (lineTotal(l) ?? 0), 0);

    const saveOrder = async () => {
        if (saving) return;
        setSaving(true);
        // The order server.
        await new Promise((r) => setTimeout(r, 400));
        setSaving(false);
        setToast({
            text: \`Order saved: SO-10482, \${filled.length} \${filled.length === 1 ? "line" : "lines"}\`,
        });
    };

    // The app's own key: Ctrl+S saves the order from anywhere on the page, even in an open editor.
    const shortcuts = {
        "mod+s": { handler: () => void saveOrder(), scope: "page", inInputs: true },
    } as const;

    // Per cell keys: + and - step the quantity, Ctrl+Delete removes the line.
    const onCellKeyDown = useCallback(
        (params: GridCellParams<Line>, event: globalThis.KeyboardEvent) => {
            if (params.cellMode === "edit") return;
            const line = params.row;
            if (event.key === "Delete" && event.ctrlKey && isLine(line)) {
                event.preventDefault();
                setLines((all) => all.filter((l) => l.id !== line.id));
                return;
            }
            if (params.field !== "qty" || !isLine(line)) return;
            const step = event.key === "+" ? 1 : event.key === "-" ? -1 : 0;
            if (!step) return;
            event.preventDefault();
            const qty = Math.max(1, (line.qty ?? 0) + step);
            void api.current?.setCellValues([{ id: line.id, field: "qty", value: qty }]);
        },
        [api],
    );

    return (
        <Box>
            <ControlBar>
                <TextField
                    select
                    size="small"
                    label="Customer"
                    value={customer}
                    onChange={(e) => setCustomer(e.target.value)}
                    sx={{ minWidth: 220 }}
                >
                    {CUSTOMERS.map((c) => (
                        <MenuItem key={c} value={c}>
                            {c}
                        </MenuItem>
                    ))}
                </TextField>
                <Choices label="Entry" value={entry} options={ENTRIES} onChange={setEntry} />
                <ValueRow label="Lines" value={integer.format(filled.length)} />
                <ValueRow label="Order total" value={money.format(total)} />
                <Button
                    variant="contained"
                    startIcon={<SaveIcon />}
                    loading={saving}
                    onClick={() => void saveOrder()}
                >
                    Save order
                </Button>
            </ControlBar>
            <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                    Order SO-10482
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    Catalog: {integer.format(catalog.length)} products
                </Typography>
            </Stack>
            <Grid<Line>
                apiRef={api}
                data={lines}
                columns={columns}
                getRowId={(l) => l.id}
                features={FEATURES}
                editing={EDITING}
                editMode={entry === "lines" ? "row" : "cell"}
                processRowUpdate={saveLine}
                onProcessRowUpdateError={(error) =>
                    setToast({ text: \`Line not saved: \${String(error)}\`, error: true })
                }
                onCellKeyDown={onCellKeyDown}
                shortcuts={shortcuts}
                tabNavigation="content"
                height={460}
            />
            <Snackbar
                open={toast !== null}
                autoHideDuration={4000}
                onClose={() => setToast(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity={toast?.error ? "error" : "success"} variant="filled">
                    {toast?.text}
                </Alert>
            </Snackbar>
        </Box>
    );
}
`;export{e as default};