var e=`import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SkipNextIcon from "@mui/icons-material/SkipNext";
import SportsSoccerIcon from "@mui/icons-material/SportsSoccer";
import {
    Box,
    Button,
    Chip,
    LinearProgress,
    List,
    ListItem,
    ListItemText,
    Paper,
    Stack,
    Tab,
    Tabs,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { alpha, createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { useEffect, useMemo, useRef, useState, type JSX } from "react";

import { Grid, type GridRow, type GridState } from "../../../index";
import { nextTask } from "../../data/d3-random";
import { ShortcutHelp, useAppShortcuts, type AppShortcut } from "../../shell/appShortcuts";
import {
    eventLabel,
    flashClass,
    matchColumns,
    MOVE_MS,
    playerColumns,
    STAT_LABELS,
    tableColumns,
} from "./leagueColumns";
import {
    LeagueSim,
    ROUNDS,
    type Match,
    type Player,
    type StatKey,
    type Standing,
} from "./leagueSim";
import "./league.css";

type View = "table" | "matches" | "players";
interface Snapshot {
    standings: Standing[];
    matches: Match[];
    players: Player[];
    round: number;
    done: boolean;
}

const SPEEDS = [
    { value: 1, label: "1×" },
    { value: 4, label: "4×" },
    { value: 15, label: "15×" },
] as const;
const byId = (x: { id: string }) => x.id;
const TABLE_FEATURES = {
    toolbar: false,
    pagination: false,
    selectionColumn: false,
    grouping: false,
    groupingZone: false,
    columnReorder: false,
} as const;
const MATCH_FEATURES = TABLE_FEATURES;
const PLAYER_FEATURES = { pagination: false, quickFilter: true, groupingZone: false } as const;
const PLAYER_PINNING = { start: ["name", "team", "position"], end: [] };
const COMPARE: StatKey[] = [
    "goals",
    "assists",
    "xg",
    "shots",
    "keyPasses",
    "passPct",
    "dribblesWon",
    "tackles",
    "duelsWon",
    "rating",
];

const zoneClass = (row: GridRow<Standing>) => {
    const s = row.original;
    const zone = s.rank <= 4 ? "league-zone-top" : s.rank >= 18 ? "league-zone-bottom" : "";
    const moving =
        s.moveDir !== 0 && performance.now() - (s.changed.rank ?? -1e9) < MOVE_MS
            ? \` league-move-\${s.moveDir > 0 ? "up" : "down"}-\${s.moveSeq % 2}\`
            : "";
    return zone + moving;
};

const useLeagueTheme = () => {
    const outer = useTheme();
    return useMemo(() => {
        const dark = outer.palette.mode === "dark";
        return createTheme(outer, {
            palette: {
                primary: { main: dark ? "#90caf9" : "#0d2c6b" },
                secondary: { main: dark ? "#ffd54f" : "#c62828" },
                ...(dark ? {} : { background: { default: "#f4f6fb", paper: "#ffffff" } }),
            },
            typography: { fontWeightBold: 800 },
        });
    }, [outer]);
};

export default function LeagueDemo(): JSX.Element {
    const theme = useLeagueTheme();
    return (
        <ThemeProvider theme={theme}>
            <LeagueApp />
        </ThemeProvider>
    );
}

function LeagueApp(): JSX.Element {
    const theme = useTheme();
    const sim = useRef<LeagueSim | null>(null);
    const [snap, setSnap] = useState<Snapshot | null>(null);
    const [playing, setPlaying] = useState(true);
    const [speed, setSpeed] = useState(1);
    const [view, setView] = useState<View>("table");
    const [panels, setPanels] = useState<GridState["detailPanelExpandedRowIds"]>(() => new Set());
    const [picked, setPicked] = useState<GridState["rowSelection"]>({});

    const publish = (s: LeagueSim) =>
        setSnap({
            standings: s.standings,
            matches: s.matches,
            players: s.players,
            round: s.round,
            done: s.done,
        });

    useEffect(() => {
        let live = true;
        void nextTask().then(() => {
            if (!live) return;
            const started = performance.now();
            sim.current = new LeagueSim();
            performance.measure("league:generate", { start: started });
            publish(sim.current);
        });
        return () => {
            live = false;
        };
    }, []);

    const ready = snap !== null;
    const done = snap?.done ?? false;
    useEffect(() => {
        if (!playing || !ready || done) return;
        const timer = setInterval(() => {
            const s = sim.current;
            if (!s) return;
            if (s.step(performance.now())) publish(s);
            if (s.done) setPlaying(false);
        }, 1000 / speed);
        return () => clearInterval(timer);
    }, [playing, speed, done, ready]);

    const nextRound = () => {
        const s = sim.current;
        if (!s?.nextRound()) return;
        publish(s);
        setPanels(new Set());
        setPlaying(true);
    };
    const shiftSpeed = (by: number) => {
        const at = SPEEDS.findIndex((s) => s.value === speed);
        setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, at + by))].value);
    };

    const shortcuts: AppShortcut[] = [
        { keys: "P", action: "Play or pause", run: () => setPlaying((p) => !p) },
        { keys: "]", action: "Faster", run: () => shiftSpeed(1) },
        { keys: "[", action: "Slower", run: () => shiftSpeed(-1) },
        { keys: "N", action: "Next match day", run: nextRound },
        { keys: "1", action: "Table", run: () => setView("table") },
        { keys: "2", action: "Matches", run: () => setView("matches") },
        { keys: "3", action: "Players", run: () => setView("players") },
        { keys: "Enter", action: "Match details" },
        { keys: "Space", action: "Pick a player" },
        { keys: "Ctrl+F", action: "Find" },
    ];
    useAppShortcuts(shortcuts);

    const pinning = useMemo<GridState["rowPinning"]>(() => {
        const rows = snap?.standings ?? [];
        return { top: rows.slice(0, 4).map((s) => s.id), bottom: rows.slice(-3).map((s) => s.id) };
    }, [snap?.standings]);
    const minute = snap ? Math.max(...snap.matches.map((m) => m.minute)) : 0;
    const goals = snap ? snap.matches.reduce((n, m) => n + m.homeGoals + m.awayGoals, 0) : 0;
    const colors = useMemo(
        () => ({
            "--league-top": theme.palette.success.main,
            "--league-bottom": theme.palette.error.main,
            "--league-flash": alpha(theme.palette.secondary.main, 0.35),
            "--league-move": alpha(theme.palette.primary.main, 0.18),
        }),
        [theme],
    );
    const compare = useMemo(() => {
        if (!snap) return [];
        const ids = Object.keys(picked)
            .filter((id) => picked[id])
            .slice(-2);
        return ids
            .map((id) => snap.players.find((p) => p.id === id))
            .filter((p): p is Player => !!p);
    }, [picked, snap]);

    return (
        <Paper variant="outlined" sx={{ p: 2, bgcolor: "background.default", ...colors }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ alignItems: "center", gap: 1.5, mb: 1, flexWrap: "wrap" }}
            >
                <SportsSoccerIcon color="primary" />
                <Typography variant="h6" component="h2" sx={{ fontWeight: 800 }}>
                    League
                </Typography>
                <Chip
                    size="small"
                    color={snap?.done ? "default" : "secondary"}
                    label={snap ? \`Match day \${snap.round} of \${ROUNDS}\` : "Loading"}
                />
                <Typography
                    variant="body2"
                    component="output"
                    aria-label="Minute"
                    sx={{ fontVariantNumeric: "tabular-nums", minWidth: 48 }}
                >
                    {snap?.done ? "Full time" : \`\${minute}′\`}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    Goals
                </Typography>
                <Typography
                    variant="body2"
                    component="output"
                    aria-label="Goals"
                    sx={{ fontWeight: 700 }}
                >
                    {goals}
                </Typography>
                <Box sx={{ flex: 1 }} />
                <Button
                    variant="contained"
                    startIcon={playing ? <PauseIcon /> : <PlayArrowIcon />}
                    onClick={() => setPlaying((p) => !p)}
                    disabled={!snap || snap.done}
                    sx={{ minWidth: 104 }}
                >
                    {playing && !snap?.done ? "Pause" : "Play"}
                </Button>
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={speed}
                    aria-label="Speed"
                    onChange={(_, v: number | null) => v && setSpeed(v)}
                >
                    {SPEEDS.map((s) => (
                        <ToggleButton key={s.value} value={s.value}>
                            {s.label}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <Button
                    startIcon={<SkipNextIcon />}
                    onClick={nextRound}
                    disabled={!snap?.done || snap.round >= ROUNDS}
                >
                    Next match day
                </Button>
                <ShortcutHelp shortcuts={shortcuts} />
            </Stack>
            <LinearProgress
                variant="determinate"
                value={(minute / 90) * 100}
                aria-label="Match time"
                sx={{ mb: 1, height: 4, borderRadius: 2 }}
            />
            <Tabs
                value={view}
                onChange={(_, v: View) => setView(v)}
                sx={{ mb: 1, minHeight: 36, "& .MuiTab-root": { minHeight: 36 } }}
            >
                <Tab value="table" label="Table" />
                <Tab value="matches" label="Matches" />
                <Tab value="players" label="Players" />
            </Tabs>
            {view === "table" && (
                <Grid
                    data={snap?.standings ?? []}
                    columns={tableColumns}
                    getRowId={byId}
                    loading={!snap}
                    features={TABLE_FEATURES}
                    rowPinning={pinning}
                    onRowPinningChange={() => {}}
                    rowClassName={zoneClass}
                    getCellClassName={flashClass}
                    initialDensity="compact"
                    aria-label="League table"
                    height={520}
                />
            )}
            {view === "matches" && (
                <Grid
                    data={snap?.matches ?? []}
                    columns={matchColumns}
                    getRowId={byId}
                    loading={!snap}
                    features={MATCH_FEATURES}
                    getCellClassName={flashClass}
                    renderDetailPanel={(row) => <MatchPanel match={row.original} />}
                    detailPanelExpandedRowIds={panels}
                    onDetailPanelExpandedRowIdsChange={setPanels}
                    aria-label="Matches"
                    height={520}
                />
            )}
            {view === "players" && (
                <Stack useFlexGap sx={{ gap: 1 }}>
                    <HeadToHead players={compare} />
                    <Grid
                        data={snap?.players ?? []}
                        columns={playerColumns}
                        getRowId={byId}
                        loading={!snap}
                        features={PLAYER_FEATURES}
                        getCellClassName={flashClass}
                        rowSelection={picked}
                        onRowSelectionChange={setPicked}
                        selection={{ clickMode: "toggle" }}
                        initialColumnPinning={PLAYER_PINNING}
                        initialSorting={[{ id: "goals", desc: true }]}
                        initialDensity="compact"
                        aria-label="Players"
                        height={compare.length === 2 ? 340 : 520}
                    />
                </Stack>
            )}
        </Paper>
    );
}

function MatchPanel({ match }: { match: Match }): JSX.Element {
    const events = match.events.filter((e) => e.kind !== "chance");
    return (
        <Stack direction="row" useFlexGap sx={{ gap: 3, p: 2, flexWrap: "wrap" }}>
            <Box sx={{ minWidth: 220 }}>
                <Typography variant="subtitle2">
                    {match.home} {match.homeGoals}–{match.awayGoals} {match.away}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    Shots {match.shots[0]}–{match.shots[1]}, possession {match.possession}–
                    {100 - match.possession}%
                </Typography>
            </Box>
            {events.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    No events yet
                </Typography>
            ) : (
                <List dense disablePadding aria-label="Match events" sx={{ minWidth: 320 }}>
                    {events.map((e, i) => (
                        <ListItem key={i} disableGutters>
                            <ListItemText
                                primary={\`\${e.minute}′ \${eventLabel(e)}: \${e.player}\`}
                                secondary={[
                                    e.teamId === match.homeId ? match.home : match.away,
                                    e.assist && \`Assist \${e.assist}\`,
                                ]
                                    .filter(Boolean)
                                    .join(", ")}
                            />
                        </ListItem>
                    ))}
                </List>
            )}
        </Stack>
    );
}

function HeadToHead({ players }: { players: Player[] }): JSX.Element {
    if (players.length < 2)
        return (
            <Typography variant="body2" color="text.secondary" sx={{ minHeight: 24 }}>
                Head to head: {players.length} of 2 players picked
            </Typography>
        );
    const [a, b] = players;
    return (
        <Paper variant="outlined" aria-label="Head to head" component="section" sx={{ p: 1.5 }}>
            <Stack direction="row" useFlexGap sx={{ justifyContent: "space-between", mb: 1 }}>
                <Typography variant="subtitle2">
                    {a.name} ({a.team})
                </Typography>
                <Typography variant="subtitle2" color="text.secondary">
                    Head to head
                </Typography>
                <Typography variant="subtitle2">
                    {b.name} ({b.team})
                </Typography>
            </Stack>
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: "1fr 120px 1fr",
                    rowGap: 0.5,
                    columnGap: 1,
                    alignItems: "center",
                }}
            >
                {COMPARE.map((key) => {
                    const max = Math.max(a[key], b[key], 1e-9);
                    return (
                        <Box key={key} sx={{ display: "contents" }}>
                            <Bar value={a[key]} max={max} lead={a[key] > b[key]} align="right" />
                            <Typography variant="caption" sx={{ textAlign: "center" }}>
                                {STAT_LABELS[key]}
                            </Typography>
                            <Bar value={b[key]} max={max} lead={b[key] > a[key]} align="left" />
                        </Box>
                    );
                })}
            </Box>
        </Paper>
    );
}

function Bar({
    value,
    max,
    lead,
    align,
}: {
    value: number;
    max: number;
    lead: boolean;
    align: "left" | "right";
}) {
    return (
        <Stack
            direction={align === "right" ? "row-reverse" : "row"}
            useFlexGap
            sx={{ alignItems: "center", gap: 1 }}
        >
            <Box
                sx={{
                    height: 8,
                    borderRadius: 1,
                    width: \`\${(value / max) * 70}%\`,
                    minWidth: 2,
                    bgcolor: lead ? "secondary.main" : "action.disabled",
                }}
            />
            <Typography
                variant="caption"
                sx={{ fontWeight: lead ? 700 : 400, fontVariantNumeric: "tabular-nums" }}
            >
                {value.toLocaleString("en-US")}
            </Typography>
        </Stack>
    );
}
`;export{e as default};