var e=`import { Box, FormControlLabel, Paper, Stack, Switch, Tab, Tabs, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import {
    useEffectEvent,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type JSX,
} from "react";

import "./ops.css";
import type { AtlasModuleProps } from "../../contract";
import { WAREHOUSES } from "../../data/entities";
import { Choices } from "../../../../shell/controls";
import { AlertsView, alertValue } from "./AlertsView";
import { CapacityView, type Thresholds } from "./CapacityView";
import { ShipmentFeed } from "./feed";
import {
    LiveView,
    liveFiltersOf,
    NO_FILTERS,
    type LiveFilters,
    type ShipmentFocus,
} from "./LiveView";
import { STATUSES, type ShipmentStatus } from "./shipments";
import { OPS_TEXT, type OpsTab, type OpsText } from "./text";
import { TimelineView } from "./TimelineView";

const TABS: readonly OpsTab[] = ["live", "capacity", "timeline", "alerts"];
const RATES = [
    { value: 20, label: "20/s" },
    { value: 200, label: "200/s" },
    { value: 1000, label: "1,000/s" },
];
const NOTIFY_GAP_MS = 20_000;

const isTab = (v: unknown): v is OpsTab => typeof v === "string" && TABS.includes(v as OpsTab);
const isStatus = (v: unknown): v is ShipmentStatus =>
    typeof v === "string" && STATUSES.includes(v as ShipmentStatus);
const num = (v: unknown, fallback: number) => (typeof v === "number" ? v : fallback);

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "error" | "warning" }) {
    return (
        <Paper variant="outlined" sx={{ px: 1.5, py: 0.75, minWidth: 104 }}>
            <Typography variant="caption" color="text.secondary" component="div">
                {label}
            </Typography>
            <Typography
                variant="h6"
                component="output"
                aria-label={label}
                sx={{
                    fontVariantNumeric: "tabular-nums",
                    color: tone ? \`\${tone}.main\` : undefined,
                }}
            >
                {value}
            </Typography>
        </Paper>
    );
}

/** The feed's counters; only this strip renders four times a second. */
function KpiStrip({ feed, t, tag }: { feed: ShipmentFeed; t: OpsText; tag: string }): JSX.Element {
    const stats = useSyncExternalStore(feed.subscribe, feed.getStats);
    const n = new Intl.NumberFormat(tag);
    return (
        <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
            <Kpi label={t.kpi.inTransit} value={n.format(stats.inTransit)} />
            <Kpi label={t.kpi.delayed} value={n.format(stats.delayed)} tone="warning" />
            <Kpi label={t.kpi.delivered} value={n.format(stats.delivered)} />
            <Kpi
                label={t.kpi.coldOver}
                value={n.format(stats.coldOver)}
                tone={stats.coldOver > 0 ? "error" : undefined}
            />
            <Kpi label={t.kpi.perSecond} value={n.format(stats.perSecond)} />
        </Stack>
    );
}

export default function Operations({
    workspace,
    params,
    state,
    onStateChange,
}: AtlasModuleProps): JSX.Element {
    const theme = useTheme();
    const language = workspace.language;
    const t = OPS_TEXT[language];
    const tag = language === "cs" ? "cs-CZ" : "en-US";
    const [feed] = useState(() => new ShipmentFeed());
    const [tab, setTab] = useState<OpsTab>(() => (isTab(state.tab) ? state.tab : "live"));
    const [live, setLive] = useState(() => state.live !== false);
    const [rate, setRate] = useState(() => num(state.rate, 200));
    const [flash, setFlash] = useState(() => state.flash !== false);
    const [thresholds, setThresholds] = useState<Thresholds>(() => ({
        warning: num(state.warning, 80),
        critical: num(state.critical, 95),
    }));
    const [volume, setVolume] = useState(() => num(state.volume, 0));
    const [days, setDays] = useState(() => num(state.days, 28));
    const [timelineWarehouse, setTimelineWarehouse] = useState<number | "all">(() =>
        typeof state.timelineWarehouse === "number" ? state.timelineWarehouse : 2,
    );
    const [focus, setFocus] = useState<ShipmentFocus | null>(null);
    const [filters, setFilters] = useState<LiveFilters>(NO_FILTERS);
    // Status filters hold the shown label, which a language switch changes.
    const [filtersLanguage, setFiltersLanguage] = useState(language);
    if (filtersLanguage !== language) {
        setFiltersLanguage(language);
        setFilters(NO_FILTERS);
    }

    const showShipment = (id: string) => {
        setTab("live");
        setFocus((f) => ({ id, nonce: (f?.nonce ?? 0) + 1 }));
        setFilters(NO_FILTERS);
    };
    const openWarehouse = (warehouse: string) => {
        setTab("live");
        setFocus(null);
        setFilters(liveFiltersOf(t, warehouse, undefined));
    };

    // A new link opens a tab, a shipment, or the live grid filtered by warehouse or status.
    const [linkParams, setLinkParams] = useState<AtlasModuleProps["params"]>(undefined);
    if (params !== linkParams) {
        setLinkParams(params);
        if (params) {
            const warehouse =
                params.warehouseId === undefined
                    ? undefined
                    : WAREHOUSES[Number(params.warehouseId)];
            const status = isStatus(params.status) ? params.status : undefined;
            if (typeof params.shipmentId === "string") showShipment(params.shipmentId);
            else if (params.tab === "timeline" && warehouse) {
                setTab("timeline");
                setTimelineWarehouse(warehouse.id);
            } else if (warehouse || status) {
                setTab(isTab(params.tab) ? params.tab : "live");
                setFocus(null);
                setFilters(liveFiltersOf(t, warehouse?.name, status));
            } else if (isTab(params.tab)) setTab(params.tab);
        }
    }

    useEffect(() => feed.connect(workspace), [feed, workspace]);
    useEffect(() => feed.setRate(rate), [feed, rate]);
    useEffect(() => feed.setFlash(flash), [feed, flash]);
    useEffect(() => {
        if (!live) return;
        feed.start();
        return () => feed.stop();
    }, [feed, live]);

    // The shell's callback may change every render: state goes out only when a value changed.
    const report = useEffectEvent((next: Record<string, unknown>) => onStateChange(next));
    const mounted = useRef(false);
    useEffect(() => {
        if (!mounted.current) {
            mounted.current = true;
            return;
        }
        report({
            tab,
            live,
            rate,
            flash,
            warning: thresholds.warning,
            critical: thresholds.critical,
            volume,
            days,
            timelineWarehouse,
        });
    }, [tab, live, rate, flash, thresholds, volume, days, timelineWarehouse]);

    // Critical alerts reach the workspace, at most one notice every 20 s.
    const lastNotice = useRef(0);
    useEffect(
        () =>
            feed.onAlert((alert) => {
                if (alert.severity !== "critical") return;
                const now = performance.now();
                if (now - lastNotice.current < NOTIFY_GAP_MS) return;
                lastNotice.current = now;
                workspace.notify({
                    text: t.alerts.message(alert.kind, alert.shipmentId, alertValue(alert, tag)),
                    tone: "error",
                    link: { module: "operations", params: { shipmentId: alert.shipmentId } },
                });
            }),
        [feed, workspace, t, tag],
    );

    const colors = useMemo(() => {
        const p = theme.palette;
        return {
            "--ops-weekend": alpha(p.text.primary, 0.04),
            "--ops-neutral": p.grey[p.mode === "dark" ? 700 : 400],
            "--ops-neutral-text": p.getContrastText(p.grey[p.mode === "dark" ? 700 : 400]),
            ...Object.fromEntries(
                (["primary", "info", "warning", "error", "success"] as const).flatMap((c) => [
                    [\`--ops-\${c}\`, p[c].main],
                    [\`--ops-\${c}-text\`, p[c].contrastText],
                ]),
            ),
        };
    }, [theme]);

    return (
        <Box
            sx={{
                ...colors,
                height: "100%",
                minHeight: 560,
                // Short screens scroll the module rather than clip its lower controls.
                overflow: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                p: { xs: 1, sm: 2 },
            }}
        >
            <Stack
                direction="row"
                useFlexGap
                sx={{
                    flexWrap: "wrap",
                    gap: 2,
                    alignItems: "center",
                    justifyContent: "space-between",
                }}
            >
                <KpiStrip feed={feed} t={t} tag={tag} />
                <Stack
                    direction="row"
                    useFlexGap
                    sx={{ flexWrap: "wrap", gap: 2, alignItems: "center" }}
                >
                    <FormControlLabel
                        control={<Switch checked={live} onChange={(_, on) => setLive(on)} />}
                        label={t.feed.live}
                    />
                    <FormControlLabel
                        control={<Switch checked={flash} onChange={(_, on) => setFlash(on)} />}
                        label={t.feed.flash}
                    />
                    <Choices label={t.feed.rate} value={rate} options={RATES} onChange={setRate} />
                </Stack>
            </Stack>
            <Tabs
                value={tab}
                onChange={(_, next: OpsTab) => setTab(next)}
                variant="scrollable"
                allowScrollButtonsMobile
                aria-label={t.grid.live}
            >
                {TABS.map((id) => (
                    <Tab key={id} value={id} label={t.tabs[id]} id={\`ops-tab-\${id}\`} />
                ))}
            </Tabs>
            <Box
                role="tabpanel"
                aria-labelledby="ops-tab-live"
                hidden={tab !== "live"}
                sx={{
                    flex: 1,
                    minHeight: 0,
                    display: tab === "live" ? "flex" : "none",
                    flexDirection: "column",
                }}
            >
                <LiveView
                    key={language}
                    feed={feed}
                    t={t}
                    language={language}
                    workspace={workspace}
                    filters={filters}
                    onFiltersChange={setFilters}
                    focus={focus}
                    shown={tab === "live"}
                />
            </Box>
            <Box
                role="tabpanel"
                aria-labelledby={\`ops-tab-\${tab}\`}
                hidden={tab === "live"}
                key={\`\${tab}-\${language}\`}
                sx={{
                    flex: 1,
                    minHeight: 0,
                    display: tab === "live" ? "none" : "flex",
                    flexDirection: "column",
                }}
            >
                {tab === "capacity" && (
                    <CapacityView
                        t={t}
                        language={language}
                        thresholds={thresholds}
                        onThresholds={setThresholds}
                        volume={volume}
                        onVolume={setVolume}
                        onOpenShipments={openWarehouse}
                    />
                )}
                {tab === "timeline" && (
                    <TimelineView
                        feed={feed}
                        t={t}
                        language={language}
                        warehouseId={timelineWarehouse}
                        onWarehouse={setTimelineWarehouse}
                        days={days}
                        onDays={setDays}
                        onOpen={showShipment}
                    />
                )}
                {tab === "alerts" && (
                    <AlertsView feed={feed} t={t} language={language} onOpen={showShipment} />
                )}
            </Box>
        </Box>
    );
}
`;export{e as default};