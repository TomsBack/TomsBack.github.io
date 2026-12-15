var e=`import { useCallback, useLayoutEffect, useMemo, useRef, type JSX } from "react";

import {
    Grid,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridState,
    type OnCellEditCommit,
} from "../../../../../index";
import { product } from "../../data/entities";
import { lineAmount, type OrderLine } from "./data/orderModel";
import { productBySku } from "./data/products";
import type { OrdersWords } from "./i18n";

/** A line as the grid shows it; a blank line (\`productId\` -1) waits for a SKU. */
export interface LineRow {
    readonly lineId: string;
    readonly productId: number;
    readonly sku: string;
    readonly product: string;
    readonly quantity: number | null;
    readonly unitPrice: number | null;
    readonly discount: number;
    readonly amount: number | null;
}

export const BLANK = -1;

export const blankLine = (lineId: string): OrderLine => ({
    lineId,
    productId: BLANK,
    quantity: 1,
    unitPrice: 0,
    discount: 0,
});

const rowOf = (line: OrderLine): LineRow => {
    if (line.productId === BLANK)
        return {
            lineId: line.lineId,
            productId: BLANK,
            sku: "",
            product: "",
            quantity: null,
            unitPrice: null,
            discount: line.discount,
            amount: null,
        };
    const p = product(line.productId);
    return {
        lineId: line.lineId,
        productId: line.productId,
        sku: p.sku,
        product: p.name,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        discount: line.discount,
        amount: lineAmount(line),
    };
};

const FEATURES = {
    pagination: false,
    toolbar: false,
    groupingZone: false,
    columnReorder: false,
    grouping: false,
} as const;
const lineId = (r: LineRow) => r.lineId;

interface Props {
    lines: readonly OrderLine[];
    onChange: (lines: OrderLine[]) => void;
    words: OrdersWords;
    /** Keeps one blank line at the end, so typing past the last line adds one. */
    growing?: boolean;
    height: number;
    rowSelection?: GridState["rowSelection"];
    onRowSelectionChange?: (next: GridState["rowSelection"]) => void;
}

/**
 * Order lines that type like a spreadsheet: a typed key edits the focused cell, Enter saves and
 * moves down, and a pasted block fills SKUs, quantities and discounts.
 */
export default function LinesGrid({
    lines,
    onChange,
    words,
    growing,
    height,
    rowSelection,
    onRowSelectionChange,
}: Props): JSX.Element {
    const { t } = words;
    const rows = useMemo(() => lines.map(rowOf), [lines]);
    // A paste commits cell after cell before the next render: each builds on the last.
    const latest = useRef(lines);
    useLayoutEffect(() => {
        latest.current = lines;
    }, [lines]);

    const columns = useMemo<GridColumnDef<LineRow>[]>(
        () => [
            textColumn<LineRow>("sku", {
                header: t.sku,
                size: 116,
                meta: {
                    editable: true,
                    validate: (value) =>
                        value === "" || productBySku(String(value)) ? undefined : t.unknownSku,
                },
            }),
            textColumn<LineRow>("product", { header: t.product, size: 240, flex: 1 }),
            numberColumn<LineRow>("quantity", {
                header: t.quantity,
                size: 80,
                meta: {
                    editable: (row: LineRow) => row.productId !== BLANK,
                    footer: "sum",
                    validate: (value) =>
                        typeof value === "number" &&
                        Number.isInteger(value) &&
                        value >= 1 &&
                        value <= 999
                            ? undefined
                            : t.qtyRule,
                },
            }),
            numberColumn<LineRow>("unitPrice", {
                header: t.unitPrice,
                size: 110,
                format: { style: "currency", currency: "EUR" },
            }),
            numberColumn<LineRow>("discount", {
                header: t.discount,
                size: 96,
                format: { style: "unit", unit: "percent" },
                meta: {
                    editable: (row: LineRow) => row.productId !== BLANK,
                    validate: (value) =>
                        typeof value === "number" && value >= 0 && value <= 30
                            ? undefined
                            : t.discountRule,
                },
            }),
            numberColumn<LineRow>("amount", {
                header: t.amount,
                size: 120,
                format: { style: "currency", currency: "EUR" },
                meta: { footer: "sum" },
            }),
        ],
        [t],
    );

    const commit = useCallback<OnCellEditCommit<LineRow>>(
        ({ rowId, columnId, value }) => {
            let next = latest.current.map((line): OrderLine => {
                if (line.lineId !== rowId) return line;
                if (columnId === "sku") {
                    if (value === "" || value == null) return blankLine(line.lineId);
                    const p = productBySku(String(value));
                    if (!p) return line;
                    return { ...line, productId: p.id, unitPrice: p.price };
                }
                if (columnId === "quantity") return { ...line, quantity: Number(value) };
                if (columnId === "discount") return { ...line, discount: Number(value) };
                return line;
            });
            if (growing && next.at(-1)?.productId !== BLANK)
                next = [...next, blankLine(\`new-\${Date.now().toString(36)}-\${next.length}\`)];
            latest.current = next;
            onChange(next);
        },
        [growing, onChange],
    );

    return (
        <Grid<LineRow>
            aria-label={words.t.lines}
            data={rows}
            columns={columns}
            getRowId={lineId}
            features={FEATURES}
            onCellEditCommit={commit}
            rowSelection={rowSelection}
            onRowSelectionChange={onRowSelectionChange}
            density="compact"
            height={height}
        />
    );
}
`;export{e as default};