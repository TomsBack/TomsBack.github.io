var e=`import { Autocomplete, Box, FormControlLabel, Switch, TextField } from "@mui/material";
import { useEffect, useMemo, useRef, useState, type JSX } from "react";

import { dateColumn, Grid, numberColumn, useGridApiRef, type GridColumnDef } from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { LiveFeed } from "./liveFeed";
import {
    bucketReading,
    makeSensors,
    SENSOR_TYPES,
    TICK_MS,
    timeRows,
    type Sensor,
    type TimeRow,
} from "./sensorData";
import { levelClass, SensorSparkline } from "./sparkline";
import "./sensor.css";

const SENSOR_COUNT = 300;
/** Raw rows of history before the feed starts: 1,000,000 ticks, about 14 hours. */
const HISTORY = 1_000_000;
/** Tick 0's time: the history ends now. */
const EPOCH = Date.now() - HISTORY * TICK_MS;

const ZOOMS = [
    { value: 1, label: "50 ms" },
    { value: 20, label: "1 s" },
    { value: 200, label: "10 s" },
    { value: 1_200, label: "1 min" },
] as const;
type Zoom = (typeof ZOOMS)[number]["value"];

const LAYOUTS = [
    { value: "type", label: "By type" },
    { value: "flat", label: "Flat" },
] as const;
type Layout = (typeof LAYOUTS)[number]["value"];

const count = new Intl.NumberFormat("en-US");
const rowId = (r: TimeRow) => r.tick;

const timeColumn = (zoom: Zoom): GridColumnDef<TimeRow> =>
    dateColumn<TimeRow>((r) => EPOCH + r.tick * TICK_MS, {
        id: "time",
        header: "Time",
        size: zoom === 1 ? 150 : 180,
        enableHiding: false,
        footer: "Last 3 s",
        format:
            zoom === 1
                ? {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      fractionalSecondDigits: 2,
                  }
                : {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                  },
    });

const sensorColumn = (s: Sensor, index: number, feed: LiveFeed): GridColumnDef<TimeRow> =>
    numberColumn<TimeRow>((r) => bucketReading(s, r.tick, r.span), {
        id: s.id,
        header: s.code,
        size: 104,
        enableGrouping: false,
        format: { minimumFractionDigits: s.type.decimals, maximumFractionDigits: s.type.decimals },
        meta: {
            cellClassRules: {
                "sd-warn": (p) => levelClass(s, p.value as number) === "sd-warn",
                "sd-alarm": (p) => levelClass(s, p.value as number) === "sd-alarm",
            },
        },
        footer: () => <SensorSparkline feed={feed} sensor={s} index={index} />,
    });

export default function SensorDashboardDemo(): JSX.Element {
    const [sensors] = useState(() => makeSensors(SENSOR_COUNT));
    const [feed] = useState(() => new LiveFeed(sensors, HISTORY));
    const api = useGridApiRef<TimeRow>();
    const [zoom, setZoom] = useState<Zoom>(1);
    const [layout, setLayout] = useState<Layout>("type");
    const [live, setLive] = useState(true);
    const [follow, setFollow] = useState(true);
    // Rows up to the feed's tick at each zoom; later rows arrive through updateRows.
    const [data, setData] = useState(() => timeRows(0, HISTORY, 1));
    const covered = useRef(HISTORY);
    const total = useRef(data.length);
    const [rate, setRate] = useState(0);

    const sensorColumns = useMemo(
        () => sensors.map((s, i) => sensorColumn(s, i, feed)),
        [sensors, feed],
    );
    const columns = useMemo<GridColumnDef<TimeRow>[]>(() => {
        if (layout === "flat") return [timeColumn(zoom), ...sensorColumns];
        const groups = SENSOR_TYPES.map((type) => ({
            id: \`type-\${type.id}\`,
            header: \`\${type.label} (\${type.unit})\`,
            columns: sensorColumns.filter((_, i) => sensors[i].type === type),
        }));
        return [timeColumn(zoom), ...groups];
    }, [layout, zoom, sensorColumns, sensors]);

    // New readings: complete rows of the zoom go into the grid; the newest stays in view when following.
    const followRef = useRef(follow);
    useEffect(() => void (followRef.current = follow), [follow]);
    useEffect(() => {
        const off = feed.onTicks((_, to) => {
            const rows = timeRows(covered.current, to, zoom);
            if (rows.length === 0) return;
            covered.current = rows[rows.length - 1].tick + zoom;
            total.current += rows.length;
            const at = total.current - 1;
            api.current?.updateRows(rows, () => {
                if (followRef.current) api.current?.scrollToIndexes({ rowIndex: at, align: "end" });
            });
        });
        return () => void off();
    }, [feed, zoom, api]);

    useEffect(() => {
        if (live) feed.start();
        else feed.stop();
        return () => feed.stop();
    }, [feed, live]);

    // Readings a second, measured twice a second.
    useEffect(() => {
        let last = feed.delivered;
        let at = performance.now();
        const timer = window.setInterval(() => {
            const now = performance.now();
            setRate(((feed.delivered - last) * 1000) / (now - at));
            last = feed.delivered;
            at = now;
        }, 500);
        return () => window.clearInterval(timer);
    }, [feed]);

    const changeZoom = (next: Zoom) => {
        const rows = timeRows(0, feed.tick, next);
        covered.current = rows.length ? rows[rows.length - 1].tick + next : 0;
        total.current = rows.length;
        setZoom(next);
        setData(rows);
        setFollow(true);
    };

    // The newest row in view after a new zoom: the history at the new zoom ends there.
    useEffect(() => {
        api.current?.scrollToIndexes({ rowIndex: data.length - 1, align: "end" });
    }, [api, data]);

    const findColumn = (s: Sensor | null) => {
        if (!s) return;
        const index = api.current?.table.getVisibleLeafColumns().findIndex((c) => c.id === s.id);
        if (index !== undefined && index >= 0)
            api.current?.scrollToIndexes({ colIndex: index, align: "center" });
    };

    // A scroll up by wheel or key stops following; the switch turns it back on.
    const stopFollowing = (e: { deltaY?: number; key?: string }) => {
        if ((e.deltaY ?? 0) < 0 || ["ArrowUp", "PageUp", "Home"].includes(e.key ?? ""))
            setFollow(false);
    };

    return (
        <Box>
            <ControlBar>
                <Choices label="Zoom" value={zoom} options={ZOOMS} onChange={changeZoom} />
                <Choices label="Columns" value={layout} options={LAYOUTS} onChange={setLayout} />
                <FormControlLabel
                    control={<Switch checked={live} onChange={(e) => setLive(e.target.checked)} />}
                    label="Live"
                />
                <FormControlLabel
                    control={
                        <Switch checked={follow} onChange={(e) => setFollow(e.target.checked)} />
                    }
                    label="Follow"
                />
                <Autocomplete
                    size="small"
                    sx={{ width: 240 }}
                    options={sensors}
                    getOptionLabel={(s) => \`\${s.code} · \${s.type.label} · \${s.place}\`}
                    onChange={(_, s) => findColumn(s)}
                    renderInput={(params) => <TextField {...params} label="Find sensor" />}
                />
                <ValueRow label="Readings/s" value={count.format(Math.round(rate))} />
            </ControlBar>
            <Box onWheel={stopFollowing} onKeyDown={stopFollowing}>
                <Grid
                    key={zoom}
                    data={data}
                    columns={columns}
                    getRowId={rowId}
                    apiRef={api}
                    aria-label="Sensor readings"
                    height={640}
                    density="compact"
                    features={{
                        pagination: false,
                        groupingZone: false,
                        grouping: false,
                        selectionColumn: false,
                    }}
                    initialColumnPinning={{ start: ["time"], end: [] }}
                />
            </Box>
        </Box>
    );
}
`;export{e as default};