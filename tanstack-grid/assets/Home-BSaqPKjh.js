var e=`import CheckIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import ClearIcon from "@mui/icons-material/ClearAll";
import OpenIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import SnoozeIcon from "@mui/icons-material/SnoozeOutlined";
import {
    Box,
    Button,
    ButtonBase,
    Chip,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Paper,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type JSX,
    type MouseEvent,
} from "react";
import {
    currencyColumn,
    dateColumn,
    Grid,
    numberColumn,
    sparklineColumn,
    statusColumn,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type OnCellEditCommit,
} from "../../../../../index";
import type { AtlasLink, AtlasModuleProps, AtlasWorkspace } from "../../contract";
import { languageTag } from "../../shell/language";
import { clearRecent, linkSubject, readRecent, subscribeRecent } from "../../shell/recent";
import { MODULES_BY_ID } from "../../shell/registry";
import { moduleTitle } from "../../shell/text";
import {
    type Alert,
    type AlertKind,
    type AlertSeverity,
    type AlertStatus,
    categorySales,
    type CategoryDay,
    type Kpi,
    kpis,
    morningAlerts,
    regionSales,
    type RegionDay,
    today,
} from "./homeData";
import { homeText } from "./homeText";
import "./home.css";

type Text = ReturnType<typeof homeText>;

const SEVERITIES: readonly AlertSeverity[] = ["high", "medium", "low"];
const STATUSES: readonly AlertStatus[] = ["new", "seen", "snoozed", "done"];
const SEVERITY_COLOR = { high: "error", medium: "warning", low: "info" } as const;
const STATUS_COLOR = {
    new: "primary",
    seen: "default",
    snoozed: "warning",
    done: "success",
} as const;
const NO_TOOLBAR = {
    toolbar: false,
    pagination: false,
    groupingZone: false,
    columnReorder: false,
    selectionColumn: false,
} as const;

/** A link that keeps its address for new tabs and opens in the workspace on a plain click. */
const atlasHref = (link: AtlasLink): string => {
    const query = new URLSearchParams({ demo: "atlas", view: link.module });
    for (const [k, v] of Object.entries(link.params ?? {}))
        query.set(\`p.\${k}\`, typeof v === "string" ? v : JSON.stringify(v));
    return \`?\${query}\`;
};

const plainClick = (e: MouseEvent) =>
    e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

function Spark({ values, color }: { values: readonly number[]; color: string }): JSX.Element {
    const w = 96;
    const h = 28;
    const low = Math.min(...values);
    const span = Math.max(...values) - low || 1;
    const d = values
        .map(
            (v, i) =>
                \`\${i ? "L" : "M"}\${((i / (values.length - 1)) * w).toFixed(1)} \${(h - 2 - ((v - low) / span) * (h - 4)).toFixed(1)}\`,
        )
        .join("");
    return (
        <svg
            width={w}
            height={h}
            viewBox={\`0 0 \${w} \${h}\`}
            aria-hidden
            style={{ display: "block" }}
        >
            <path d={d} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" />
        </svg>
    );
}

function KpiTile({
    kpi,
    text,
    tag,
    workspace,
}: {
    kpi: Kpi;
    text: Text;
    tag: string;
    workspace: AtlasWorkspace;
}): JSX.Element {
    const money = kpi.id === "revenue" || kpi.id === "average";
    const value = new Intl.NumberFormat(
        tag,
        money ? { style: "currency", currency: "USD", maximumFractionDigits: 0 } : {},
    ).format(kpi.value);
    const pct = new Intl.NumberFormat(tag, {
        style: "percent",
        maximumFractionDigits: 1,
        signDisplay: "exceptZero",
    }).format(kpi.change);
    const good = kpi.lowerIsBetter ? kpi.change <= 0 : kpi.change >= 0;
    const label = text.kpi[kpi.id];
    const body = (
        <Stack sx={{ p: 1.5, gap: 0.5, width: "100%", alignItems: "stretch", textAlign: "start" }}>
            <Typography variant="body2" color="text.secondary">
                {label}
            </Typography>
            <Stack
                direction="row"
                sx={{ alignItems: "flex-end", justifyContent: "space-between", gap: 1 }}
            >
                <Typography
                    variant="h5"
                    component="p"
                    sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
                >
                    {value}
                </Typography>
                <Box sx={{ color: good ? "success.main" : "error.main" }}>
                    <Spark values={kpi.trend} color="currentColor" />
                </Box>
            </Stack>
            <Typography
                variant="caption"
                sx={{ color: good ? "success.main" : "error.main", fontWeight: 600 }}
            >
                {\`\${kpi.change >= 0 ? "▲" : "▼"} \${pct} \`}
                <Box component="span" sx={{ color: "text.secondary", fontWeight: 400 }}>
                    {text.vsLastWeek}
                </Box>
            </Typography>
        </Stack>
    );
    return (
        <Paper variant="outlined" sx={{ display: "flex", overflow: "hidden" }}>
            {kpi.link ? (
                <ButtonBase
                    component="a"
                    href={atlasHref(kpi.link)}
                    aria-label={\`\${label}: \${value}\`}
                    onClick={(e: MouseEvent) => {
                        if (!plainClick(e)) return;
                        e.preventDefault();
                        workspace.open(kpi.link!);
                    }}
                    sx={{ width: "100%", "&:hover": { bgcolor: "action.hover" } }}
                >
                    {body}
                </ButtonBase>
            ) : (
                body
            )}
        </Paper>
    );
}

function ChartCard<T extends object>({
    title,
    chartTitle,
    data,
    columns,
    type,
    ariaLabel,
}: {
    title: string;
    chartTitle: string;
    data: T[];
    columns: GridColumnDef<T>[];
    type: "line" | "donut";
    ariaLabel: string;
}): JSX.Element {
    const apiRef = useGridApiRef<T>();
    // One docked chart per card; Activity hides it with the tab and opens it again on return.
    useEffect(() => {
        const api = apiRef.current;
        const id = api?.openChart({
            type,
            title: chartTitle,
            dock: "docked",
            legend: type === "line",
        });
        return () => {
            if (id) api?.closeChart(id);
        };
    }, [apiRef, chartTitle, type]);
    return (
        <Paper
            variant="outlined"
            sx={{ p: 1.5, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}
        >
            <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
                {title}
            </Typography>
            <Grid
                apiRef={apiRef}
                data={data}
                columns={columns}
                aria-label={ariaLabel}
                height={type === "line" ? 250 : 222}
                features={NO_TOOLBAR}
                cellSelection
                chartsIntegration={{ dock: "docked" }}
            />
        </Paper>
    );
}

function RecentList({
    text,
    language,
    workspace,
}: {
    text: Text;
    language: AtlasWorkspace["language"];
    workspace: AtlasWorkspace;
}): JSX.Element {
    const snapshot = useSyncExternalStore(
        subscribeRecent,
        () => globalThis.localStorage?.getItem("meridian-atlas-recent") ?? "[]",
    );
    const recent = useMemo(() => (snapshot ? readRecent() : []), [snapshot]);
    const tag = languageTag(language);
    return (
        <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
            <Stack direction="row" sx={{ alignItems: "center", mb: 0.5 }}>
                <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600, flex: 1 }}>
                    {text.recent}
                </Typography>
                <Button
                    size="small"
                    startIcon={<ClearIcon />}
                    disabled={recent.length === 0}
                    onClick={clearRecent}
                >
                    {text.clear}
                </Button>
            </Stack>
            {recent.length === 0 ? (
                <Typography color="text.secondary" variant="body2" sx={{ py: 2 }}>
                    {text.noRecent}
                </Typography>
            ) : (
                <List dense aria-label={text.recent} disablePadding>
                    {recent.map(({ link, at }) => {
                        const module = MODULES_BY_ID.get(link.module);
                        const Icon = module?.icon;
                        return (
                            <ListItemButton
                                key={\`\${link.module}-\${JSON.stringify(link.params)}\`}
                                component="a"
                                href={atlasHref(link)}
                                onClick={(e: MouseEvent) => {
                                    if (!plainClick(e)) return;
                                    e.preventDefault();
                                    workspace.open(link);
                                }}
                            >
                                {Icon && (
                                    <ListItemIcon sx={{ minWidth: 36 }}>
                                        <Icon fontSize="small" />
                                    </ListItemIcon>
                                )}
                                <ListItemText
                                    primary={
                                        linkSubject(link) ??
                                        (module ? moduleTitle(module, language) : link.module)
                                    }
                                    secondary={\`\${module ? moduleTitle(module, language) : link.module} · \${new Date(at).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit" })}\`}
                                />
                            </ListItemButton>
                        );
                    })}
                </List>
            )}
        </Paper>
    );
}

/** The morning overview: numbers, two charts, the alerts to work through and recent items. */
export default function Home({
    workspace,
    params,
    state,
    onStateChange,
}: AtlasModuleProps): JSX.Element {
    const { language } = workspace;
    const text = homeText(language);
    const tag = languageTag(language);
    const [day, setDay] = useState(today);
    const [alerts, setAlerts] = useState<Alert[]>(() => morningAlerts(today()));
    const initialSeverity = (params?.severity ?? state.severity) as AlertSeverity | undefined;
    const [severity, setSeverity] = useState<AlertSeverity | "all">(
        initialSeverity && SEVERITIES.includes(initialSeverity) ? initialSeverity : "all",
    );
    // A link with \`severity\` (the "Show high alerts" command) sets the filter again.
    const [seenParams, setSeenParams] = useState(params);
    if (params !== seenParams) {
        setSeenParams(params);
        const next = params?.severity as AlertSeverity | undefined;
        if (next && SEVERITIES.includes(next)) setSeverity(next);
    }

    const chooseSeverity = (next: AlertSeverity | "all") => {
        setSeverity(next);
        onStateChange({ ...state, severity: next === "all" ? undefined : next });
    };

    // Live alerts from the other modules' events.
    useEffect(() => {
        const add = (kind: AlertKind, subject: string, link: AtlasLink, amount = 0) => {
            const alert: Alert = {
                id: \`L\${Date.now()}-\${Math.random().toString(36).slice(2, 7)}\`,
                at: new Date(),
                kind,
                severity: "medium",
                subject,
                amount,
                link,
                status: "new",
            };
            setAlerts((list) => [alert, ...list].slice(0, 500));
        };
        const offs = [
            workspace.subscribe("stock-changed", (e) =>
                add("stock", \`\${e.sku}, \${e.warehouseId}\`, { module: "catalog" }),
            ),
            workspace.subscribe("shipment-changed", (e) => {
                if (e.shipmentIds.length > 0)
                    add(
                        "shipment",
                        e.shipmentIds.slice(0, 3).join(", "),
                        { module: "operations", params: { shipmentId: e.shipmentIds[0] } },
                        e.shipmentIds.length,
                    );
            }),
            workspace.subscribe("order-changed", (e) => {
                if (e.orderIds.length > 0)
                    add(
                        "large-order",
                        text.liveOrders(e.orderIds.length),
                        { module: "orders", params: { orderId: e.orderIds[0] } },
                        e.orderIds.length,
                    );
            }),
        ];
        return () => offs.forEach((off) => off());
    }, [workspace, text]);

    const tiles = useMemo(() => kpis(day), [day]);
    const regions = useMemo(() => regionSales(day), [day]);
    const categories = useMemo(() => categorySales(day), [day]);

    const regionColumns = useMemo<GridColumnDef<RegionDay>[]>(
        () => [
            dateColumn<RegionDay>("date", {
                header: text.date,
                size: 120,
                format: { month: "short", day: "numeric", weekday: "short" },
            }),
            ...(["Europe", "Americas", "Asia Pacific"] as const).map((r) =>
                currencyColumn<RegionDay>(r, {
                    id: r,
                    header: text.regionNames[r] ?? r,
                    size: 120,
                    format: { maximumFractionDigits: 0 },
                }),
            ),
        ],
        [text],
    );
    const categoryColumns = useMemo<GridColumnDef<CategoryDay>[]>(
        () => [
            textColumn<CategoryDay>((c) => text.categoryNames[c.category] ?? c.category, {
                id: "category",
                header: text.category,
                size: 110,
            }),
            currencyColumn<CategoryDay>("revenue", {
                header: text.revenue,
                size: 120,
                format: { maximumFractionDigits: 0 },
            }),
            numberColumn<CategoryDay>("orders", { header: text.orders, size: 90 }),
            numberColumn<CategoryDay>((c) => c.margin / 100, {
                id: "margin",
                header: text.margin,
                size: 90,
                format: { style: "percent", maximumFractionDigits: 1 },
            }),
            sparklineColumn<CategoryDay>("trend", { header: text.trend, size: 130 }),
        ],
        [text],
    );

    const alertsRef = useRef(alerts);
    useEffect(() => {
        alertsRef.current = alerts;
    });
    const setStatus = useCallback(
        (id: string, status: AlertStatus) => {
            const alert = alertsRef.current.find((a) => a.id === id);
            if (!alert || alert.status === status) return;
            const write = (next: AlertStatus) =>
                setAlerts((list) => list.map((a) => (a.id === id ? { ...a, status: next } : a)));
            write(status);
            if (status === "done" || status === "snoozed") {
                workspace.notify({
                    text:
                        status === "done"
                            ? text.alertDone(alert.subject)
                            : text.alertSnoozed(alert.subject),
                    tone: status === "done" ? "success" : "info",
                    action: { label: text.undo, run: () => write(alert.status) },
                });
            }
        },
        [text, workspace],
    );

    const alertColumns = useMemo<GridColumnDef<Alert>[]>(
        () => [
            statusColumn<Alert>("severity", {
                header: text.severity,
                size: 110,
                colors: SEVERITY_COLOR,
                labels: text.severityLabel,
            }),
            dateColumn<Alert>("at", {
                header: text.time,
                size: 90,
                format: { hour: "2-digit", minute: "2-digit" },
            }),
            textColumn<Alert>((a) => text.kindLabel[a.kind], {
                id: "kind",
                header: text.kind,
                size: 170,
            }),
            textColumn<Alert>("subject", {
                header: text.subject,
                size: 300,
                flex: 1,
                cell: (info) => {
                    const alert = info.row.original;
                    return (
                        <a
                            className="atlas-link"
                            href={atlasHref(alert.link)}
                            tabIndex={-1}
                            onClick={(e) => {
                                if (!plainClick(e)) return;
                                e.preventDefault();
                                workspace.open(alert.link);
                            }}
                        >
                            {alert.subject}
                        </a>
                    );
                },
            }),
            textColumn<Alert>(
                (a) =>
                    text.amountOf[a.kind]?.(a.amount) ??
                    new Intl.NumberFormat(tag, {
                        style: "currency",
                        currency: "USD",
                        maximumFractionDigits: 0,
                    }).format(a.amount),
                {
                    id: "amount",
                    header: text.amount,
                    size: 130,
                },
            ),
            textColumn<Alert>(
                (a) => {
                    const m = MODULES_BY_ID.get(a.link.module);
                    return m ? moduleTitle(m, language) : a.link.module;
                },
                { id: "where", header: text.where, size: 120 },
            ),
            statusColumn<Alert>("status", {
                header: text.status,
                size: 120,
                colors: STATUS_COLOR,
                labels: text.statusLabel,
                meta: { editable: true, editor: "select", editorOptions: [...STATUSES] },
            }),
            textColumn<Alert>("id", {
                id: "actions",
                header: text.actions,
                size: 132,
                enableSorting: false,
                enableColumnFilter: false,
                enableGlobalFilter: false,
                cell: (info) => {
                    const alert = info.row.original;
                    return (
                        <span className="atlas-cell-actions">
                            <button
                                type="button"
                                tabIndex={-1}
                                title={text.open}
                                aria-label={text.open}
                                onClick={() => workspace.open(alert.link)}
                            >
                                <OpenIcon fontSize="small" />
                            </button>
                            <button
                                type="button"
                                tabIndex={-1}
                                title={text.snooze}
                                aria-label={text.snooze}
                                disabled={alert.status === "snoozed"}
                                onClick={() => setStatus(alert.id, "snoozed")}
                            >
                                <SnoozeIcon fontSize="small" />
                            </button>
                            <button
                                type="button"
                                tabIndex={-1}
                                title={text.markDone}
                                aria-label={text.markDone}
                                disabled={alert.status === "done"}
                                onClick={() => setStatus(alert.id, "done")}
                            >
                                <CheckIcon fontSize="small" />
                            </button>
                        </span>
                    );
                },
            }),
        ],
        [language, setStatus, tag, text, workspace],
    );

    const shown = useMemo(
        () => (severity === "all" ? alerts : alerts.filter((a) => a.severity === severity)),
        [alerts, severity],
    );
    const counts = useMemo(() => {
        const c: Record<string, number> = { all: alerts.length };
        for (const a of alerts) c[a.severity] = (c[a.severity] ?? 0) + 1;
        return c;
    }, [alerts]);

    const onEdit = useCallback<OnCellEditCommit<Alert>>(
        ({ row, columnId, value }) => {
            if (columnId === "status") setStatus(row.id, value as AlertStatus);
        },
        [setStatus],
    );

    const dateLine = new Date(day * 86_400_000).toLocaleDateString(tag, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });

    return (
        <Box
            className="atlas-home"
            // Columns follow the pane's width, so a split pane gets the narrow layout.
            sx={{
                p: { xs: 1, sm: 2 },
                display: "flex",
                flexDirection: "column",
                gap: 2,
                containerType: "inline-size",
            }}
        >
            <Stack direction="row" sx={{ alignItems: "baseline", gap: 1.5, flexWrap: "wrap" }}>
                <Typography variant="h5" component="h2" sx={{ fontWeight: 600 }}>
                    {text.title}
                </Typography>
                <Typography color="text.secondary">{dateLine}</Typography>
                <Box sx={{ flex: 1 }} />
                <Button size="small" startIcon={<RefreshIcon />} onClick={() => setDay(today())}>
                    {text.refresh}
                </Button>
            </Stack>
            <Box
                component="ul"
                aria-label={text.title}
                sx={{
                    display: "grid",
                    gap: 1.5,
                    m: 0,
                    p: 0,
                    listStyle: "none",
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                    "@container (min-width: 640px)": {
                        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    },
                    "@container (min-width: 1180px)": {
                        gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
                    },
                }}
            >
                {tiles.map((kpi) => (
                    <Box component="li" key={kpi.id} sx={{ display: "grid" }}>
                        <KpiTile kpi={kpi} text={text} tag={tag} workspace={workspace} />
                    </Box>
                ))}
            </Box>
            <Box
                sx={{
                    display: "grid",
                    gap: 1.5,
                    gridTemplateColumns: "minmax(0, 1fr)",
                    "@container (min-width: 960px)": {
                        gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)",
                    },
                }}
            >
                <ChartCard
                    title={text.salesByRegion}
                    chartTitle={text.chartRegion}
                    data={regions}
                    columns={regionColumns}
                    type="line"
                    ariaLabel={text.salesByRegion}
                />
                <ChartCard
                    title={text.salesByCategory}
                    chartTitle={text.chartCategory}
                    data={categories}
                    columns={categoryColumns}
                    type="donut"
                    ariaLabel={text.salesByCategory}
                />
            </Box>
            <Box
                sx={{
                    display: "grid",
                    gap: 1.5,
                    gridTemplateColumns: "minmax(0, 1fr)",
                    "@container (min-width: 1100px)": {
                        gridTemplateColumns: "minmax(0, 3fr) minmax(0, 1fr)",
                    },
                    alignItems: "start",
                }}
            >
                <Paper
                    variant="outlined"
                    sx={{ p: 1.5, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}
                >
                    <Stack direction="row" sx={{ alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
                            {text.alerts}
                        </Typography>
                        <Chip size="small" label={text.alertsShown(shown.length, alerts.length)} />
                        <Box sx={{ flex: 1 }} />
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={severity}
                            onChange={(_, next: AlertSeverity | "all" | null) =>
                                next && chooseSeverity(next)
                            }
                            aria-label={text.severity}
                        >
                            {(["all", ...SEVERITIES] as const).map((s) => (
                                <ToggleButton key={s} value={s} sx={{ px: 1.25, gap: 0.75 }}>
                                    {s === "all" ? text.all : text.severityLabel[s]}
                                    <Box
                                        component="span"
                                        sx={(t) => ({
                                            px: 0.75,
                                            borderRadius: 1,
                                            bgcolor: alpha(t.palette.text.primary, 0.08),
                                            fontSize: 12,
                                        })}
                                    >
                                        {counts[s] ?? 0}
                                    </Box>
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                    </Stack>
                    <Grid
                        data={shown}
                        columns={alertColumns}
                        getRowId={(a) => a.id}
                        aria-label={text.alerts}
                        height={420}
                        features={{ quickFilter: true, pagination: false, groupingZone: false }}
                        onCellEditCommit={onEdit}
                        onCellKeyDown={(cell, e) => {
                            if (e.key === "Enter" && cell.field !== "status") {
                                e.preventDefault();
                                workspace.open(cell.row.link);
                            }
                        }}
                        rowClassName={(row) =>
                            row.original.status === "done" ? "atlas-row-done" : ""
                        }
                        cardLayout="auto"
                        cardFields={{
                            title: "subject",
                            subtitle: "kind",
                            fields: ["severity", "at", "amount", "status"],
                        }}
                    />
                </Paper>
                <RecentList text={text} language={language} workspace={workspace} />
            </Box>
        </Box>
    );
}
`;export{e as default};