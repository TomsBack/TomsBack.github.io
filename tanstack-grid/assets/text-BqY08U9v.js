var e=`import type { ShipmentMode, ShipmentStatus } from "./shipments";
import type { AlertKind, AlertSeverity } from "./feed";

export type OpsTab = "live" | "capacity" | "timeline" | "alerts";

const en = {
    tabs: {
        live: "Live shipments",
        capacity: "Capacity",
        timeline: "Timeline",
        alerts: "Alerts",
    } satisfies Record<OpsTab, string>,
    kpi: {
        inTransit: "In transit",
        delayed: "Delayed",
        delivered: "Delivered",
        coldOver: "Over 8 °C",
        perSecond: "Updates/s",
        alerts: "Alerts",
    },
    feed: { live: "Live", rate: "Rate", flash: "Flash" },
    col: {
        id: "Shipment",
        flow: "Flow",
        warehouse: "Warehouse",
        region: "Region",
        partner: "Partner",
        country: "Country",
        carrier: "Carrier",
        mode: "Mode",
        sku: "SKU",
        units: "Units",
        weight: "Weight",
        status: "Status",
        progress: "Progress",
        eta: "ETA",
        delay: "Delay",
        temp: "Temp",
        tempTrend: "Temp trend",
        scan: "Last scan",
    },
    flow: { in: "Inbound", out: "Outbound" },
    status: {
        planned: "Planned",
        loading: "Loading",
        transit: "In transit",
        customs: "Customs",
        delayed: "Delayed",
        delivered: "Delivered",
    } satisfies Record<ShipmentStatus, string>,
    mode: { road: "Road", rail: "Rail", sea: "Sea", air: "Air" } satisfies Record<
        ShipmentMode,
        string
    >,
    checkpoints: ["Origin dock", "Cross-dock", "Border", "Regional hub", "Last mile"],
    detail: {
        departs: "Departs",
        planned: "Planned arrival",
        customer: "Customer",
        product: "Product",
        reorder: "Reorder",
        cold: "Cold chain",
        limit: "Limit",
        close: "Close",
    },
    capacity: {
        thresholds: "Thresholds",
        average: "Average",
        warning: "Warning at",
        critical: "Critical at",
        volume: "Volume",
        peak: "Peak",
        weeksCritical: "Weeks critical",
        week: (n: number) => \`W\${n}\`,
        quarter: (n: number) => \`Q\${n}\`,
        thisWeek: "This week",
        use: "Use",
        pallets: "Pallets",
        capacity: "Capacity",
        shipments: "Shipments",
        ok: "OK",
        warningChip: "Warning",
        criticalChip: "Critical",
        chart: "Chart",
    },
    timeline: {
        days: "Days",
        warehouse: "Warehouse",
        all: "All",
        today: "Today",
        late: (h: number) => \`+\${h} h\`,
    },
    alerts: {
        time: "Time",
        severity: "Severity",
        kind: "Kind",
        shipment: "Shipment",
        value: "Reading",
        open: "Open",
        clear: "Clear",
        empty: "No alerts",
        severities: { critical: "Critical", warning: "Warning" } satisfies Record<
            AlertSeverity,
            string
        >,
        kinds: { delay: "Delay", temp: "Temperature" } satisfies Record<AlertKind, string>,
        /** The event message of a new alert: the result first. */
        message: (kind: AlertKind, id: string, value: string) =>
            kind === "delay" ? \`Late \${value}: \${id}\` : \`Cold chain \${value}: \${id}\`,
    },
    notFound: (id: string) => \`Not in feed: \${id}\`,
    grid: {
        live: "Live shipments",
        capacity: "Warehouse capacity by week",
        timeline: "Shipment timeline",
        alerts: "Alerts",
    },
};

export type OpsText = typeof en;

const cs: OpsText = {
    tabs: {
        live: "Živé zásilky",
        capacity: "Kapacita",
        timeline: "Časová osa",
        alerts: "Upozornění",
    },
    kpi: {
        inTransit: "Na cestě",
        delayed: "Zpožděné",
        delivered: "Doručené",
        coldOver: "Nad 8 °C",
        perSecond: "Změny/s",
        alerts: "Upozornění",
    },
    feed: { live: "Živě", rate: "Tempo", flash: "Zvýraznění" },
    col: {
        id: "Zásilka",
        flow: "Směr",
        warehouse: "Sklad",
        region: "Oblast",
        partner: "Partner",
        country: "Země",
        carrier: "Dopravce",
        mode: "Doprava",
        sku: "SKU",
        units: "Kusy",
        weight: "Hmotnost",
        status: "Stav",
        progress: "Průběh",
        eta: "Příjezd",
        delay: "Zpoždění",
        temp: "Teplota",
        tempTrend: "Vývoj teploty",
        scan: "Poslední sken",
    },
    flow: { in: "Příchozí", out: "Odchozí" },
    status: {
        planned: "Plánováno",
        loading: "Nakládka",
        transit: "Na cestě",
        customs: "Celnice",
        delayed: "Zpožděno",
        delivered: "Doručeno",
    },
    mode: { road: "Silnice", rail: "Železnice", sea: "Moře", air: "Letecky" },
    checkpoints: ["Výchozí rampa", "Překladiště", "Hranice", "Regionální sklad", "Rozvoz"],
    detail: {
        departs: "Odjezd",
        planned: "Plánovaný příjezd",
        customer: "Zákazník",
        product: "Produkt",
        reorder: "Doobjednat",
        cold: "Chlazení",
        limit: "Limit",
        close: "Zavřít",
    },
    capacity: {
        thresholds: "Prahy",
        average: "Průměr",
        warning: "Varování od",
        critical: "Kritické od",
        volume: "Objem",
        peak: "Špička",
        weeksCritical: "Kritické týdny",
        week: (n: number) => \`T\${n}\`,
        quarter: (n: number) => \`\${n}. čtvrtletí\`,
        thisWeek: "Tento týden",
        use: "Využití",
        pallets: "Palety",
        capacity: "Kapacita",
        shipments: "Zásilky",
        ok: "V pořádku",
        warningChip: "Varování",
        criticalChip: "Kritické",
        chart: "Graf",
    },
    timeline: {
        days: "Dny",
        warehouse: "Sklad",
        all: "Vše",
        today: "Dnes",
        late: (h: number) => \`+\${h} h\`,
    },
    alerts: {
        time: "Čas",
        severity: "Závažnost",
        kind: "Druh",
        shipment: "Zásilka",
        value: "Hodnota",
        open: "Otevřít",
        clear: "Vymazat",
        empty: "Žádná upozornění",
        severities: { critical: "Kritické", warning: "Varování" },
        kinds: { delay: "Zpoždění", temp: "Teplota" },
        message: (kind: AlertKind, id: string, value: string) =>
            kind === "delay" ? \`Zpoždění \${value}: \${id}\` : \`Chlazení \${value}: \${id}\`,
    },
    notFound: (id: string) => \`Není v přehledu: \${id}\`,
    grid: {
        live: "Živé zásilky",
        capacity: "Kapacita skladů po týdnech",
        timeline: "Časová osa zásilek",
        alerts: "Upozornění",
    },
};

export const OPS_TEXT: Record<"en" | "cs", OpsText> = { en, cs };

/** "45 min" or "3 h 20 min". */
export const formatDelay = (minutes: number): string => {
    if (minutes <= 0) return "";
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h === 0 ? \`\${m} min\` : m === 0 ? \`\${h} h\` : \`\${h} h \${m} min\`;
};
`;export{e as default};