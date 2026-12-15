var e=`import { Box, MenuItem, Stack, TextField } from "@mui/material";
import { useCallback, useMemo, useSyncExternalStore, type CSSProperties, type JSX } from "react";

import {
    createGridColumnHelper,
    csCZ,
    enUS,
    Grid,
    statusColumn,
    textColumn,
    type GridCellParams,
    type GridColumnDef,
} from "../../../../../index";
import { WAREHOUSES } from "../../data/entities";
import { Choices } from "../../../../shell/controls";
import { isoWeek } from "./capacity";
import type { ShipmentFeed } from "./feed";
import { STATUS_COLORS } from "./liveColumns";
import { DAY_MS, startOfToday, type Shipment, type ShipmentStatus } from "./shipments";
import type { OpsText } from "./text";

const BEFORE = 5;
const RANGES = [
    { value: 14, label: "14" },
    { value: 28, label: "28" },
    { value: 42, label: "42" },
];
const MAX_ROWS = 2000;
const FEATURES = {
    pagination: false,
    grouping: false,
    columnReorder: false,
    selectionColumn: false,
} as const;
const PINNING = { start: ["id"], end: [] };
const rowId = (s: Shipment) => s.id;
const col = createGridColumnHelper<Shipment>();

const dayField = (offset: number) => \`d\${offset}\`;

/** Where a shipment's bar runs, in days from today, delay included. */
const span = (s: Shipment) => ({ from: s.departDay, to: s.plannedDay + s.delayMin / 1440 });

const BAR_BASE: CSSProperties = {
    position: "absolute",
    top: 5,
    bottom: 5,
    borderRadius: 6,
    display: "flex",
    alignItems: "center",
    paddingInline: 6,
    overflow: "hidden",
    whiteSpace: "nowrap",
    fontSize: "0.75rem",
    fontWeight: 600,
};
const barColor = (status: ShipmentStatus) => {
    const c = STATUS_COLORS[status];
    return c === "default" ? "var(--ops-neutral)" : \`var(--ops-\${c})\`;
};
const barText = (status: ShipmentStatus) => {
    const c = STATUS_COLORS[status];
    return c === "default" ? "var(--ops-neutral-text)" : \`var(--ops-\${c}-text)\`;
};

function timelineColumns(
    t: OpsText,
    days: number,
    tag: string,
    first: number,
): GridColumnDef<Shipment>[] {
    const today = startOfToday();
    const fullDate = new Intl.DateTimeFormat(tag, {
        weekday: "long",
        day: "numeric",
        month: "long",
    });
    const month = new Intl.DateTimeFormat(tag, { month: "short" });
    const last = first + days - 1;
    // Header cells keep MUI's 16 px padding: two digits need 52 px.
    const width = days > 14 ? 52 : 72;
    const statusColors = Object.fromEntries(
        (Object.keys(STATUS_COLORS) as ShipmentStatus[]).map((s) => [
            t.status[s],
            STATUS_COLORS[s],
        ]),
    );
    const startOf = (s: Shipment) => Math.max(first, Math.floor(span(s).from));
    const endOf = (s: Shipment) => Math.min(last, Math.ceil(span(s).to) - 1);
    const day = (offset: number) => {
        const date = new Date(today + offset * DAY_MS);
        return col.accessor((s) => (startOf(s) === offset ? s.id : null), {
            id: dayField(offset),
            header: String(date.getDate()),
            size: width,
            minSize: 32,
            enableSorting: false,
            enableColumnFilter: false,
            enableResizing: false,
            enableGrouping: false,
            enableHiding: false,
            meta: {
                title: fullDate.format(date),
                colSpan: ({ row }) => {
                    const s: Shipment = row;
                    if (startOf(s) !== offset) return 1;
                    return Math.max(1, endOf(s) - offset + 1);
                },
            },
            cell: ({ row }) => {
                const s = row.original;
                if (startOf(s) !== offset || endOf(s) < offset) return null;
                const cells = endOf(s) - offset + 1;
                const { from, to } = span(s);
                const left = Math.max(0, ((from - offset) / cells) * 100);
                const right = Math.max(0, ((offset + cells - to) / cells) * 100);
                const late =
                    s.delayMin > 0 ? \` \${t.timeline.late(Math.round(s.delayMin / 60))}\` : "";
                const style: CSSProperties = {
                    ...BAR_BASE,
                    left: \`\${left}%\`,
                    right: \`\${right}%\`,
                    color: barText(s.status),
                    backgroundColor: barColor(s.status),
                };
                return (
                    <span style={style} className="ops-bar" title={\`\${s.id}\${late}\`}>
                        {s.id}
                        {late}
                    </span>
                );
            },
        });
    };
    return [
        textColumn<Shipment>("id", { header: t.col.id, size: 120 }),
        statusColumn<Shipment>((s) => t.status[s.status], {
            id: "status",
            header: t.col.status,
            size: 120,
            colors: statusColors,
        }),
        textColumn<Shipment>("partner", { header: t.col.partner, size: 160 }),
        ...weekGroups(),
    ];

    /** Day columns under one header per ISO week, "W50, Dec"; a week cut to 1 or 2 days stays unnamed. */
    function weekGroups() {
        const weeks = new Map<number, { first: Date; days: GridColumnDef<Shipment>[] }>();
        for (let offset = first; offset <= last; offset++) {
            const date = new Date(today + offset * DAY_MS);
            const w = isoWeek(date);
            const entry = weeks.get(w) ?? { first: date, days: [] };
            entry.days.push(day(offset));
            weeks.set(w, entry);
        }
        return [...weeks].map(([w, { first: date, days: columns }]) =>
            col.group({
                id: \`week-\${w}\`,
                header: columns.length > 2 ? \`\${t.capacity.week(w)}, \${month.format(date)}\` : "",
                columns,
            }),
        );
    }
}

const select = (
    rows: readonly Shipment[],
    warehouseId: number | "all",
    first: number,
    days: number,
) => {
    const last = first + days;
    const shown: Shipment[] = [];
    for (const s of rows) {
        if (warehouseId !== "all" && s.warehouseId !== warehouseId) continue;
        const { from, to } = span(s);
        if (to < first || from > last) continue;
        shown.push(s);
    }
    shown.sort((a, b) => a.departDay - b.departDay || a.index - b.index);
    return shown.length > MAX_ROWS ? shown.slice(0, MAX_ROWS) : shown;
};

export function TimelineView({
    feed,
    t,
    language,
    warehouseId,
    onWarehouse,
    days,
    onDays,
    onOpen,
}: {
    feed: ShipmentFeed;
    t: OpsText;
    language: "en" | "cs";
    warehouseId: number | "all";
    onWarehouse: (next: number | "all") => void;
    days: number;
    onDays: (next: number) => void;
    onOpen: (shipmentId: string) => void;
}): JSX.Element {
    const tag = language === "cs" ? "cs-CZ" : "en-US";
    const first = -BEFORE;
    // The plan follows the feed's slower copy, every few seconds: bars move slowly.
    const plan = useSyncExternalStore(feed.subscribe, feed.getPlan);
    const rows = useMemo(
        () => select(plan, warehouseId, first, days),
        [plan, warehouseId, first, days],
    );
    const columns = useMemo(() => timelineColumns(t, days, tag, first), [t, days, tag, first]);
    const weekends = useMemo(() => {
        const today = startOfToday();
        const set = new Set<string>();
        for (let i = first; i < first + days; i++) {
            const d = new Date(today + i * DAY_MS).getDay();
            if (d === 0 || d === 6) set.add(dayField(i));
        }
        return set;
    }, [first, days]);
    const cellClass = useCallback(
        (p: GridCellParams<Shipment>) =>
            p.field === dayField(0)
                ? "ops-today"
                : weekends.has(p.field)
                  ? "ops-weekend"
                  : undefined,
        [weekends],
    );
    const onDoubleClick = useCallback((p: GridCellParams<Shipment>) => onOpen(p.row.id), [onOpen]);
    const onKey = useCallback(
        (p: GridCellParams<Shipment>, event: KeyboardEvent) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            onOpen(p.row.id);
        },
        [onOpen],
    );

    return (
        <Stack sx={{ flex: 1, minHeight: 0, gap: 1.5 }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ flexWrap: "wrap", gap: 2, alignItems: "center" }}
            >
                <TextField
                    select
                    size="small"
                    label={t.timeline.warehouse}
                    value={String(warehouseId)}
                    onChange={(e) =>
                        onWarehouse(e.target.value === "all" ? "all" : Number(e.target.value))
                    }
                    sx={{ minWidth: 180 }}
                >
                    <MenuItem value="all">{t.timeline.all}</MenuItem>
                    {WAREHOUSES.map((w) => (
                        <MenuItem key={w.id} value={String(w.id)}>
                            {w.name}
                        </MenuItem>
                    ))}
                </TextField>
                <Choices label={t.timeline.days} value={days} options={RANGES} onChange={onDays} />
            </Stack>
            <Box
                className="ops-timeline"
                sx={{ flex: 1, minHeight: 360, display: "flex", flexDirection: "column" }}
            >
                <Grid<Shipment>
                    data={rows}
                    columns={columns}
                    getRowId={rowId}
                    locale={language === "cs" ? csCZ : enUS}
                    aria-label={t.grid.timeline}
                    features={FEATURES}
                    height="100%"
                    density="compact"
                    initialColumnPinning={PINNING}
                    getCellClassName={cellClass}
                    onCellDoubleClick={onDoubleClick}
                    onCellKeyDown={onKey}
                    showCellVerticalBorder
                />
            </Box>
        </Stack>
    );
}
`;export{e as default};