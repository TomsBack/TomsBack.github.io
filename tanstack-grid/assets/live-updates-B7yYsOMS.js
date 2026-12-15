var e=`import { Box, FormControlLabel, Switch } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useEffect, useMemo, useRef, useState, type JSX } from "react";

import "./flash.css";
import {
    Grid,
    numberColumn,
    textColumn,
    type GridApi,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { integer, seededRandom } from "../../data/d3-random";
import { makeQuotes, stepQuotes, type Quote } from "../../data/d3-quotes";

const SIZES = [
    { value: 200, label: "200" },
    { value: 10_000, label: "10k" },
    { value: 100_000, label: "100k" },
    { value: 1_000_000, label: "1M" },
];
const RATES = [
    { value: 1, label: "1/s" },
    { value: 10, label: "10/s" },
    { value: 100, label: "100/s" },
    { value: 1000, label: "1,000/s" },
];
const BATCHES = [
    { value: 1, label: "1 row" },
    { value: 12, label: "12 rows" },
];
type Feed = "array" | "api";
const FEEDS: { value: Feed; label: string }[] = [
    { value: "array", label: "New array" },
    { value: "api", label: "updateRows" },
];
const START = makeQuotes(SIZES[0].value);
const FLASH_MS = 800;
// Updates arrive between frames, as from a socket; the grid shows them once per frame.
const ARRIVAL_MS = 4;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const pct = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

const flashPrice = ({ row }: { row: { original: Quote } }) => {
    const q = row.original;
    // A cell scrolled back into view long after its change does not flash again.
    if (q.direction === 0 || performance.now() - q.changedAt > FLASH_MS) return usd.format(q.price);
    // The key restarts the flash on every change of this quote.
    return (
        <span key={q.tick} className={q.direction > 0 ? "demo-flash-up" : "demo-flash-down"}>
            {usd.format(q.price)}
        </span>
    );
};

const quoteColumns = (flash: boolean): GridColumnDef<Quote>[] => [
    textColumn<Quote>("symbol", { size: 110 }),
    textColumn<Quote>("name", { size: 170 }),
    textColumn<Quote>("sector", { size: 120 }),
    numberColumn<Quote>("price", {
        size: 120,
        format: { style: "currency", currency: "USD" },
        ...(flash && { cell: flashPrice }),
    }),
    numberColumn<Quote>("change", {
        header: "Change %",
        size: 110,
        cell: ({ row }) => {
            const c = row.original.change;
            return (
                <span className={c > 0 ? "demo-up" : c < 0 ? "demo-down" : undefined}>
                    {pct.format(c)}%
                </span>
            );
        },
    }),
    numberColumn<Quote>("volume", { size: 140, meta: { footer: "sum" } }),
];
const FLASH_COLUMNS = quoteColumns(true);
const PLAIN_COLUMNS = quoteColumns(false);
const quoteId = (q: Quote) => q.symbol;
const PAGE_SIZES = [50, 200];
const FEATURES = { quickFilter: true };

export default function LiveUpdatesDemo(): JSX.Element {
    const theme = useTheme();
    const [quotes, setQuotes] = useState(START);
    const [ticks, setTicks] = useState(0);
    const [fps, setFps] = useState(0);
    const [live, setLive] = useState(true);
    const [rate, setRate] = useState(10);
    const [batch, setBatch] = useState(12);
    const [feedKind, setFeedKind] = useState<Feed>("array");
    const [flash, setFlash] = useState(true);
    const [size, setSize] = useState(SIZES[0].value);
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({});
    const apiRef = useRef<GridApi<Quote>>(null);
    const random = useMemo(() => seededRandom(5), []);
    // The feed's own copy, changed in place: the grid only ever gets copies of it.
    const feed = useRef({ tick: 0, work: START.slice(), opens: START.map((q) => q.price) });

    const changeSize = (next: number) => {
        const quotes = next === START.length ? START : makeQuotes(next);
        feed.current = { tick: 0, work: quotes.slice(), opens: quotes.map((q) => q.price) };
        setSize(next);
        setQuotes(quotes);
        setTicks(0);
    };

    useEffect(() => {
        let last = performance.now();
        let due = 0;
        let dirty = false;
        const arrive = () => {
            const now = performance.now();
            due += ((now - last) * rate) / 1000;
            last = now;
            const f = feed.current;
            for (; due >= 1; due--) {
                const changed = stepQuotes(f.work, f.opens, random, ++f.tick, batch, now);
                if (feedKind === "api") apiRef.current?.updateRows(changed.map((i) => f.work[i]));
                else dirty = true;
            }
        };
        let frames = 0;
        let since = performance.now();
        let frame = 0;
        const onFrame = (now: number) => {
            frames++;
            if (now - since >= 1000) {
                setFps(Math.round((frames * 1000) / (now - since)));
                frames = 0;
                since = now;
            }
            if (dirty) {
                dirty = false;
                setQuotes(feed.current.work.slice());
            }
            if (live) setTicks(feed.current.tick);
            frame = requestAnimationFrame(onFrame);
        };
        frame = requestAnimationFrame(onFrame);
        const timer = live ? setInterval(arrive, ARRIVAL_MS) : 0;
        return () => {
            cancelAnimationFrame(frame);
            clearInterval(timer);
        };
    }, [live, rate, batch, feedKind, random]);

    const colors = useMemo(
        () => ({
            "--flash-up": alpha(theme.palette.success.main, 0.35),
            "--flash-down": alpha(theme.palette.error.main, 0.35),
            "--move-up": theme.palette.success.main,
            "--move-down": theme.palette.error.main,
        }),
        [theme],
    );

    return (
        <Box sx={colors}>
            <ControlBar>
                <FormControlLabel
                    control={<Switch checked={live} onChange={(_, on) => setLive(on)} />}
                    label="Live"
                />
                <FormControlLabel
                    control={<Switch checked={flash} onChange={(_, on) => setFlash(on)} />}
                    label="Flash"
                />
                <Choices label="Rate" value={rate} options={RATES} onChange={setRate} />
                <Choices label="Per update" value={batch} options={BATCHES} onChange={setBatch} />
                <Choices label="Feed" value={feedKind} options={FEEDS} onChange={setFeedKind} />
                <Choices label="Rows" value={size} options={SIZES} onChange={changeSize} />
                <ValueRow label="Updates" value={integer.format(ticks)} />
                <ValueRow label="FPS" value={fps} />
            </ControlBar>
            <Grid
                data={quotes}
                // The updateRows feed flashes through the grid: CSS only, no cell renderer.
                columns={flash && feedKind === "array" ? FLASH_COLUMNS : PLAIN_COLUMNS}
                flashOnUpdate={flash && feedKind === "api"}
                getRowId={quoteId}
                apiRef={apiRef}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
                features={FEATURES}
                initialPageSize={200}
                rowsPerPageOptions={PAGE_SIZES}
                height={560}
            />
        </Box>
    );
}
`;export{e as default};