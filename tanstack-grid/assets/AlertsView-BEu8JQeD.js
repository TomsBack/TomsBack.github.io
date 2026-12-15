var e=`import { Box, Button, Stack } from "@mui/material";
import { useCallback, useMemo, useSyncExternalStore, type JSX } from "react";

import {
    csCZ,
    dateColumn,
    enUS,
    Grid,
    statusColumn,
    textColumn,
    type GridCellParams,
    type GridColumnDef,
} from "../../../../../index";
import { ValueRow } from "../../../../shell/controls";
import type { OpsAlert, ShipmentFeed } from "./feed";
import { formatDelay, type OpsText } from "./text";

const FEATURES = { pagination: false, quickFilter: true } as const;
const rowId = (a: OpsAlert) => a.id;
const SEVERITY_COLORS = { critical: "error", warning: "warning" } as const;

export const alertValue = (a: OpsAlert, tag: string): string =>
    a.kind === "delay"
        ? formatDelay(a.value)
        : new Intl.NumberFormat(tag, {
              style: "unit",
              unit: "celsius",
              maximumFractionDigits: 1,
          }).format(a.value);

function alertColumns(
    t: OpsText,
    tag: string,
    onOpen: (shipmentId: string) => void,
): GridColumnDef<OpsAlert>[] {
    return [
        dateColumn<OpsAlert>("at", {
            header: t.alerts.time,
            size: 110,
            format: { hour: "2-digit", minute: "2-digit", second: "2-digit" },
        }),
        statusColumn<OpsAlert>((a) => t.alerts.severities[a.severity], {
            id: "severity",
            header: t.alerts.severity,
            size: 120,
            colors: {
                [t.alerts.severities.critical]: SEVERITY_COLORS.critical,
                [t.alerts.severities.warning]: SEVERITY_COLORS.warning,
            },
        }),
        textColumn<OpsAlert>((a) => t.alerts.kinds[a.kind], {
            id: "kind",
            header: t.alerts.kind,
            size: 130,
        }),
        textColumn<OpsAlert>((a) => alertValue(a, tag), {
            id: "value",
            header: t.alerts.value,
            size: 120,
            enableSorting: false,
        }),
        textColumn<OpsAlert>("shipmentId", { header: t.alerts.shipment, size: 130 }),
        textColumn<OpsAlert>("warehouse", { header: t.col.warehouse, size: 130 }),
        textColumn<OpsAlert>((a) => a.shipmentId, {
            id: "open",
            header: "",
            size: 110,
            enableSorting: false,
            enableColumnFilter: false,
            enableGrouping: false,
            enableGlobalFilter: false,
            meta: { title: t.alerts.open },
            cell: ({ row }) => (
                <Button
                    size="small"
                    tabIndex={-1}
                    onClick={() => onOpen(row.original.shipmentId)}
                    aria-label={\`\${t.alerts.open} \${row.original.shipmentId}\`}
                >
                    {t.alerts.open}
                </Button>
            ),
        }),
    ];
}

export function AlertsView({
    feed,
    t,
    language,
    onOpen,
}: {
    feed: ShipmentFeed;
    t: OpsText;
    language: "en" | "cs";
    onOpen: (shipmentId: string) => void;
}): JSX.Element {
    const tag = language === "cs" ? "cs-CZ" : "en-US";
    // A new alerts array arrives with the feed's next notice; unchanged alerts keep their rows.
    useSyncExternalStore(feed.subscribe, feed.getStats);
    const alerts = feed.alerts;
    const columns = useMemo(() => alertColumns(t, tag, onOpen), [t, tag, onOpen]);
    const onKey = useCallback(
        (p: GridCellParams<OpsAlert>, event: KeyboardEvent) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            onOpen(p.row.shipmentId);
        },
        [onOpen],
    );
    const critical = alerts.filter((a) => a.severity === "critical").length;
    const n = new Intl.NumberFormat(tag);

    return (
        <Stack sx={{ flex: 1, minHeight: 0, gap: 1.5 }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ flexWrap: "wrap", gap: 3, alignItems: "center" }}
            >
                <ValueRow label={t.kpi.alerts} value={n.format(alerts.length)} />
                <ValueRow label={t.alerts.severities.critical} value={n.format(critical)} />
                <Button
                    size="small"
                    variant="outlined"
                    disabled={alerts.length === 0}
                    onClick={() => feed.clearAlerts()}
                >
                    {t.alerts.clear}
                </Button>
            </Stack>
            <Box sx={{ flex: 1, minHeight: 320, display: "flex", flexDirection: "column" }}>
                <Grid<OpsAlert>
                    data={alerts}
                    columns={columns}
                    getRowId={rowId}
                    locale={language === "cs" ? csCZ : enUS}
                    aria-label={t.grid.alerts}
                    features={FEATURES}
                    height="100%"
                    density="compact"
                    onCellKeyDown={onKey}
                    localeText={{ noRows: t.alerts.empty }}
                    cardLayout="auto"
                />
            </Box>
        </Stack>
    );
}
`;export{e as default};