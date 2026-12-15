var e=`import type { CSSProperties } from "react";

import {
    avatarColumn,
    booleanColumn,
    dateColumn,
    numberColumn,
    statusColumn,
    textColumn,
    type CellColor,
    type GridColumnDef,
} from "../../../../../index";
import type { AtlasWorkspace } from "../../contract";
import {
    CHANNELS,
    daysLate,
    PRIORITIES,
    STATUSES,
    WAREHOUSE_NAMES,
    type Order,
} from "./data/orderModel";
import type { OrdersWords } from "./i18n";

export const STATUS_COLORS: Record<string, CellColor> = {
    Draft: "default",
    Confirmed: "info",
    Picking: "primary",
    Shipped: "primary",
    Delivered: "success",
    "On hold": "warning",
    Cancelled: "error",
    Returned: "warning",
};
const PRIORITY_COLORS: Record<string, CellColor> = {
    Standard: "default",
    Express: "warning",
    "Next day": "error",
};

const LINK: CSSProperties = {
    color: "var(--tg-accent, #1976d2)",
    cursor: "pointer",
    textDecoration: "underline",
    textUnderlineOffset: 2,
    background: "none",
    border: 0,
    padding: 0,
    font: "inherit",
};
const LATE: CSSProperties = { color: "var(--tg-error, #d32f2f)", fontWeight: 500 };
const MUTED: CSSProperties = { opacity: 0.6 };

const labelsOf = (values: readonly string[], words: OrdersWords) =>
    Object.fromEntries(values.map((v) => [v, words.v(v)]));

/** A text column whose cells show the value in the page's language. */
const wordColumn = (id: keyof Order, header: string, words: OrdersWords, size: number) =>
    textColumn<Order>(id, {
        header,
        size,
        cell: (info) => {
            const value = info.getValue();
            return value == null ? null : words.v(String(value));
        },
    });

/**
 * The order grid's columns in one language. Cells that link to another module open it through
 * the workspace; status, priority, warehouse and paid edit in place and save to the source.
 */
export function orderColumns(
    words: OrdersWords,
    workspace: AtlasWorkspace,
    /** Whole euros: pivot cells and group totals sum to billions. */
    wholeMoney = false,
): GridColumnDef<Order>[] {
    const { t } = words;
    const optionLabel = (value: string) => words.v(value);
    return [
        numberColumn<Order>("id", {
            header: t.colOrder,
            size: 118,
            format: { useGrouping: false, minimumIntegerDigits: 7 },
            meta: { footer: "count" },
        }),
        dateColumn<Order>("orderDate", {
            header: t.colDate,
            size: 132,
            format: { dateStyle: "medium", timeZone: "UTC" },
            aggregationFn: "max",
        }),
        textColumn<Order>("month", { header: t.colMonth, size: 96 }),
        avatarColumn<Order>("customer", { header: t.colCustomer, size: 180 }),
        numberColumn<Order>("customerId", {
            header: t.colCustomerId,
            size: 118,
            format: { useGrouping: false },
            cell: (info) => {
                const id = info.getValue() as number | null;
                if (id == null) return null;
                return (
                    <button
                        type="button"
                        tabIndex={-1}
                        style={LINK}
                        onClick={(e) => {
                            e.stopPropagation();
                            workspace.open({ module: "customers", params: { customerId: id } });
                        }}
                    >
                        {\`C\${String(id).padStart(7, "0")}\`}
                    </button>
                );
            },
        }),
        wordColumn("segment", t.colSegment, words, 130),
        wordColumn("country", t.colCountry, words, 120),
        wordColumn("region", t.colRegion, words, 130),
        wordColumn("channel", t.colChannel, words, 116),
        statusColumn<Order>("status", {
            header: t.colStatus,
            size: 136,
            colors: STATUS_COLORS,
            labels: labelsOf(STATUSES, words),
            meta: {
                editable: true,
                editorOptions: STATUSES,
                getOptionLabel: optionLabel,
            },
        }),
        statusColumn<Order>("priority", {
            header: t.colPriority,
            size: 118,
            colors: PRIORITY_COLORS,
            labels: labelsOf(PRIORITIES, words),
            meta: { editable: true, editorOptions: PRIORITIES, getOptionLabel: optionLabel },
        }),
        textColumn<Order>("warehouse", {
            header: t.colWarehouse,
            size: 120,
            meta: { editable: true, editorOptions: WAREHOUSE_NAMES },
        }),
        textColumn<Order>("rep", { header: t.colRep, size: 140 }),
        numberColumn<Order>("lines", {
            header: t.colLines,
            size: 84,
            aggregationFn: "mean",
            format: { maximumFractionDigits: 1 },
            meta: { footer: "avg" },
        }),
        numberColumn<Order>("units", {
            header: t.colUnits,
            size: 120,
            aggregationFn: "sum",
            meta: { footer: "sum" },
        }),
        numberColumn<Order>("total", {
            header: t.colTotal,
            size: 170,
            format: {
                style: "currency",
                currency: "EUR",
                ...(wholeMoney && { maximumFractionDigits: 0 }),
            },
            aggregationFn: "sum",
            meta: { footer: "sum", footerFormat: (value) => words.euros.format(value) },
        }),
        dateColumn<Order>("shipDate", {
            header: t.colShipped,
            size: 124,
            format: { dateStyle: "medium", timeZone: "UTC" },
        }),
        textColumn<Order>((o) => (o.orderDate ? daysLate(o) : null), {
            id: "late",
            header: t.colLate,
            size: 96,
            enableSorting: false,
            enableColumnFilter: false,
            enableGrouping: false,
            enableGlobalFilter: false,
            cell: (info) => {
                const days = info.getValue() as number | null;
                if (days == null) return null;
                return days > 0 ? (
                    <span style={LATE}>{words.f("daysLate", { n: days })}</span>
                ) : (
                    <span style={MUTED}>{t.onTime}</span>
                );
            },
        }),
        booleanColumn<Order>("paid", { header: t.colPaid, size: 90, meta: { editable: true } }),
    ];
}

/** Channels for selects, in the page's language. */
export const channelOptions = (words: OrdersWords) =>
    CHANNELS.map((c) => ({ value: c, label: words.v(c) }));
`;export{e as default};