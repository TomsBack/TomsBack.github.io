var e=`import {
    dateColumn,
    numberColumn,
    progressColumn,
    sparklineColumn,
    statusColumn,
    textColumn,
    type GridColumnDef,
} from "../../../../../index";
import { COLD_LIMIT_C, type Shipment, type ShipmentStatus } from "./shipments";
import { formatDelay, type OpsText } from "./text";

export const STATUS_COLORS: Record<ShipmentStatus, string> = {
    planned: "default",
    loading: "info",
    transit: "primary",
    customs: "warning",
    delayed: "error",
    delivered: "success",
};

const ETA_FORMAT: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
};

/** Columns of the live grid in the module's language. */
export function liveColumns(t: OpsText): GridColumnDef<Shipment>[] {
    const statusColors = Object.fromEntries(
        (Object.keys(STATUS_COLORS) as ShipmentStatus[]).map((s) => [
            t.status[s],
            STATUS_COLORS[s],
        ]),
    );
    return [
        textColumn<Shipment>("id", { header: t.col.id, size: 128 }),
        statusColumn<Shipment>((s) => t.status[s.status], {
            id: "status",
            header: t.col.status,
            size: 132,
            colors: statusColors,
        }),
        progressColumn<Shipment>("progress", {
            header: t.col.progress,
            enableGlobalFilter: false,
            size: 150,
            color: (_, s) => (s.status === "delayed" ? "error" : "primary"),
        }),
        // Search skips numbers and dates: formatting 20,000 dates per key costs more than it finds.
        dateColumn<Shipment>("eta", {
            header: t.col.eta,
            size: 150,
            format: ETA_FORMAT,
            enableGlobalFilter: false,
        }),
        numberColumn<Shipment>("delayMin", {
            header: t.col.delay,
            size: 120,
            enableGlobalFilter: false,
            cell: ({ row }) => formatDelay(row.original.delayMin),
            meta: { footer: "max", footerFormat: formatDelay },
        }),
        textColumn<Shipment>((s) => t.checkpoints[s.scan], {
            id: "scan",
            header: t.col.scan,
            size: 150,
            cell: ({ row }) => t.checkpoints[row.original.scan],
        }),
        numberColumn<Shipment>("tempC", {
            header: t.col.temp,
            size: 100,
            enableGlobalFilter: false,
            format: { style: "unit", unit: "celsius", maximumFractionDigits: 1 },
            meta: {
                cellClassRules: {
                    "ops-hot": (p) => typeof p.value === "number" && p.value > COLD_LIMIT_C,
                },
            },
        }),
        sparklineColumn<Shipment>("temps", {
            header: t.col.tempTrend,
            color: "info",
            width: 88,
            enableGlobalFilter: false,
        }),
        textColumn<Shipment>((s) => (s.inbound ? t.flow.in : t.flow.out), {
            id: "flow",
            header: t.col.flow,
            size: 110,
        }),
        textColumn<Shipment>("warehouse", { header: t.col.warehouse, size: 120 }),
        textColumn<Shipment>("partner", { header: t.col.partner, size: 170 }),
        textColumn<Shipment>("country", { header: t.col.country, size: 120 }),
        textColumn<Shipment>("carrier", { header: t.col.carrier, size: 150 }),
        textColumn<Shipment>((s) => t.mode[s.mode], {
            id: "mode",
            header: t.col.mode,
            size: 100,
        }),
        textColumn<Shipment>("sku", { header: t.col.sku, size: 110 }),
        numberColumn<Shipment>("units", {
            header: t.col.units,
            size: 100,
            enableGlobalFilter: false,
            meta: { footer: "sum" },
        }),
        numberColumn<Shipment>("weightKg", {
            header: t.col.weight,
            size: 120,
            enableGlobalFilter: false,
            format: { style: "unit", unit: "kilogram", maximumFractionDigits: 0 },
            meta: { footer: "sum" },
        }),
    ];
}
`;export{e as default};