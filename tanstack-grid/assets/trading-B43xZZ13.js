var e=`import { Box, FormControlLabel, Stack, Switch } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useEffect, useMemo, useRef, useState, type JSX } from "react";

import "./trading.css";
import {
    colorScale,
    currencyColumn,
    dataBar,
    Grid,
    numberColumn,
    ratingColumn,
    sparklineColumn,
    statusColumn,
    textColumn,
    type ConditionalFormatRule,
    type GridCellParams,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { integer, seededRandom } from "../../data/d3-random";
import { makePositions, stepPositions, totalsOf, type Position } from "./tradingData";

const SIZES = [
    { value: 200, label: "200" },
    { value: 2_000, label: "2k" },
    { value: 20_000, label: "20k" },
];
const RATES = [
    { value: 1, label: "1/s" },
    { value: 4, label: "4/s" },
    { value: 10, label: "10/s" },
    { value: 30, label: "30/s" },
];
const START = makePositions(SIZES[0].value);
const FLASH_MS = 800;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const signedUsd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    signDisplay: "exceptZero",
});
const pct = new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
});
const PAGE_SIZES = [50, 200];

const columns: GridColumnDef<Position>[] = [
    textColumn<Position>("symbol", { size: 110 }),
    textColumn<Position>("name", { size: 160 }),
    statusColumn<Position>("signal", {
        size: 100,
        colors: { Buy: "success", Sell: "error" },
    }),
    currencyColumn<Position>("price", { size: 120, locale: "en-US", trend: (p) => p.direction }),
    numberColumn<Position>("change", {
        header: "Change",
        size: 110,
        cell: (info) => pct.format((info.getValue() as number) / 100),
    }),
    sparklineColumn<Position>("history", { header: "Last 30 ticks", width: 110 }),
    numberColumn<Position>("shares", { size: 100, locale: "en-US" }),
    currencyColumn<Position>("value", {
        header: "Market value",
        size: 150,
        locale: "en-US",
        meta: { footer: "sum", footerFormat: (v) => usd.format(v) },
    }),
    currencyColumn<Position>("pnl", {
        header: "Profit/loss",
        size: 140,
        locale: "en-US",
        trend: (p) => p.pnl,
        meta: { footer: "sum", footerFormat: (v) => signedUsd.format(v) },
    }),
    textColumn<Position>("sector", { size: 110 }),
    ratingColumn<Position>("rating", { header: "Analysts", size: 120 }),
];

const FORMATS: ConditionalFormatRule<Position>[] = [
    {
        columns: ["change"],
        style: colorScale({ min: -3, max: 3, colors: ["error", "transparent", "success"] }),
    },
    { columns: ["value"], style: dataBar({ min: 0, max: 500_000 }) },
    { columns: ["pnl"], style: dataBar({ min: -20_000, max: 20_000, color: "success" }) },
];

/** Flashes a price that moved in the last 800 ms; the class alternates so each move restarts it. */
const flashClass = ({ field, row }: GridCellParams<Position>) => {
    if (field !== "price" || row.direction === 0) return undefined;
    if (performance.now() - row.changedAt > FLASH_MS) return undefined;
    return \`trade-\${row.direction > 0 ? "up" : "down"}-\${row.tick % 2}\`;
};

const positionId = (p: Position) => p.symbol;

export default function TradingDemo(): JSX.Element {
    const theme = useTheme();
    const [positions, setPositions] = useState(START);
    const [ticks, setTicks] = useState(0);
    const [live, setLive] = useState(true);
    const [flash, setFlash] = useState(true);
    const [rate, setRate] = useState(4);
    const [size, setSize] = useState(SIZES[0].value);
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({});
    const random = useMemo(() => seededRandom(11), []);
    // The feed's own copy, so a tick never computes inside a state updater.
    const feed = useRef({ tick: 0, positions: START });

    const changeSize = (next: number) => {
        const fresh = next === START.length ? START : makePositions(next);
        feed.current = { tick: 0, positions: fresh };
        setSize(next);
        setPositions(fresh);
        setTicks(0);
    };

    useEffect(() => {
        if (!live) return;
        const timer = setInterval(() => {
            const tick = ++feed.current.tick;
            const moves = Math.max(8, Math.round(feed.current.positions.length / 50));
            feed.current.positions = stepPositions(
                feed.current.positions,
                random,
                tick,
                moves,
                performance.now(),
            );
            setPositions(feed.current.positions);
            setTicks(tick);
        }, 1000 / rate);
        return () => clearInterval(timer);
    }, [live, rate, random]);

    const totals = useMemo(() => totalsOf(positions), [positions]);
    const colors = useMemo(
        () => ({
            "--flash-up": alpha(theme.palette.success.main, 0.35),
            "--flash-down": alpha(theme.palette.error.main, 0.35),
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
                    label="Flash changes"
                />
                <Choices label="Rate" value={rate} options={RATES} onChange={setRate} />
                <Choices label="Rows" value={size} options={SIZES} onChange={changeSize} />
                <ValueRow label="Updates" value={integer.format(ticks)} />
            </ControlBar>
            <Grid
                data={positions}
                columns={columns}
                getRowId={positionId}
                conditionalFormatting={FORMATS}
                getCellClassName={flash ? flashClass : undefined}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
                initialColumnPinning={{ start: ["symbol"], end: [] }}
                initialPageSize={200}
                rowsPerPageOptions={PAGE_SIZES}
                height={520}
            />
            <Stack
                direction="row"
                useFlexGap
                sx={{
                    flexWrap: "wrap",
                    gap: 3,
                    mt: 1,
                    px: 1.5,
                    py: 0.75,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1,
                }}
            >
                <ValueRow label="Positions" value={integer.format(positions.length)} />
                <ValueRow label="Market value" value={usd.format(totals.value)} />
                <ValueRow label="Profit/loss" value={signedUsd.format(totals.pnl)} />
                <ValueRow label="Up" value={integer.format(totals.up)} />
                <ValueRow label="Down" value={integer.format(totals.down)} />
            </Stack>
        </Box>
    );
}
`;export{e as default};