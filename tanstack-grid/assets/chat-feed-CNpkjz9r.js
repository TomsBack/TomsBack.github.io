var e=`import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import { Box, Button, Chip, TextField } from "@mui/material";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type JSX,
} from "react";

import { Grid, useGridApiRef, type GridScrollEdges } from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { integer } from "../../data/d3-random";
import { ChatServer, type Message } from "./chatServer";
import { feedColumns } from "./feedColumns";
import { feedRows, type DayRow, type FeedRow } from "./feedRows";
import "./chatFeed.css";

const server = new ChatServer();
const PAGE = 50;
// e2e: \`?open=N\` opens with the newest N messages instead of one page.
const OPEN = Number(new URLSearchParams(globalThis.location?.search ?? "").get("open")) || PAGE;
const UNREAD = 8;

const FEATURES = {
    pagination: false,
    selectionColumn: false,
    sorting: false,
    columnFilters: false,
    grouping: false,
    groupingZone: false,
    columnReorder: false,
    quickFilter: true,
} as const;
const SELECTION = { clickMode: "none", drag: false, keyboard: false } as const;
const HIDDEN_BUTTONS = { export: true, chooser: true, reset: true };
const rowId = (row: FeedRow) => row.id;

const LIVE = [
    { value: "on", label: "On" },
    { value: "off", label: "Off" },
] as const;
const LATENCIES = [
    { value: 0, label: "0 ms" },
    { value: 400, label: "400 ms" },
    { value: 1500, label: "1.5 s" },
];
type History = "loading" | "more" | "start";
const HISTORY_TEXT: Record<History, string> = {
    loading: "Loading",
    more: "More above",
    start: "Start reached",
};

export default function ChatFeedDemo(): JSX.Element {
    const api = useGridApiRef<FeedRow>();
    const [messages, setMessages] = useState<Message[]>([]);
    const [firstUnread, setFirstUnread] = useState<string | null>(null);
    const [days] = useState(() => new Map<string, DayRow>());
    const rows = useMemo(
        () => feedRows(messages, firstUnread, days),
        [messages, firstUnread, days],
    );
    const [history, setHistory] = useState<History>("loading");
    const [unseen, setUnseen] = useState(0);
    const [live, setLive] = useState<"on" | "off">("on");
    const [latency, setLatency] = useState(server.latencyMs);
    const [draft, setDraft] = useState("");
    // Latest values for the scroll and push handlers.
    const rowsRef = useRef(rows);
    const messagesRef = useRef(messages);
    const historyRef = useRef(history);
    useLayoutEffect(() => {
        rowsRef.current = rows;
        messagesRef.current = messages;
        historyRef.current = history;
    }, [rows, messages, history]);
    const atBottomRef = useRef(true);
    const jumpRef = useRef(false);

    useEffect(() => {
        let gone = false;
        void server.latest(OPEN).then((latest) => {
            if (gone) return;
            setMessages(latest);
            setFirstUnread(latest[latest.length - UNREAD].id);
            setHistory(latest[0].seq === 0 ? "start" : "more");
        });
        return () => {
            gone = true;
        };
    }, []);

    const loadOlder = useCallback(async () => {
        const oldest = messagesRef.current[0];
        if (!oldest || historyRef.current !== "more") return;
        historyRef.current = "loading";
        setHistory("loading");
        const older = await server.before(oldest.seq, PAGE);
        setMessages((ms) => [...older, ...ms]);
        setHistory(older.length > 0 && older[0].seq > 0 ? "more" : "start");
    }, []);

    // The grid says where the view is: the top loads older messages, the bottom clears the count.
    const onScrollEdgeChange = useCallback(
        ({ atTop, atBottom }: GridScrollEdges) => {
            atBottomRef.current = atBottom;
            if (atBottom) setUnseen(0);
            if (atTop) void loadOlder();
        },
        [loadOlder],
    );

    useEffect(
        () =>
            server.subscribe((m) => {
                setMessages((ms) => [...ms, m]);
                if (m.mine) jumpRef.current = true;
                else if (!atBottomRef.current) setUnseen((n) => n + 1);
            }),
        [],
    );
    useEffect(() => {
        if (live === "off") return;
        const timer = setInterval(() => server.pushIncoming(), 2500);
        return () => clearInterval(timer);
    }, [live]);

    const toEnd = useCallback(() => {
        setUnseen(0);
        api.current?.scrollToIndexes({ rowIndex: rowsRef.current.length - 1, align: "end" });
    }, [api]);
    // A message of mine goes to the end even when the view was up in the history.
    useEffect(() => {
        if (!jumpRef.current) return;
        jumpRef.current = false;
        toEnd();
    }, [rows, toEnd]);

    const send = () => {
        const text = draft.trim();
        if (!text) return;
        server.send(text);
        setDraft("");
    };

    return (
        <Box>
            <ControlBar>
                <Choices label="Live" value={live} options={LIVE} onChange={setLive} />
                <Choices
                    label="Latency"
                    value={latency}
                    options={LATENCIES}
                    onChange={(ms) => {
                        server.latencyMs = ms;
                        setLatency(ms);
                    }}
                />
                <ValueRow label="Loaded" value={integer.format(messages.length)} />
                <ValueRow label="History" value={HISTORY_TEXT[history]} />
            </ControlBar>
            <Box className="chat-feed">
                <Grid<FeedRow>
                    data={rows}
                    columns={feedColumns}
                    getRowId={rowId}
                    apiRef={api}
                    aria-label="Messages"
                    height={600}
                    dynamicRowHeight
                    scrollAnchor="bottom"
                    onScrollEdgeChange={onScrollEdgeChange}
                    features={FEATURES}
                    selection={SELECTION}
                    hideToolbarButtons={HIDDEN_BUTTONS}
                    loading={messages.length === 0}
                />
                {unseen > 0 && (
                    <Chip
                        className="chat-new"
                        color="primary"
                        icon={<ArrowDownwardIcon />}
                        label={\`\${integer.format(unseen)} new\`}
                        onClick={toEnd}
                    />
                )}
            </Box>
            <Box
                component="form"
                sx={{ display: "flex", gap: 1, mt: 2 }}
                onSubmit={(e) => {
                    e.preventDefault();
                    send();
                }}
            >
                <TextField
                    size="small"
                    label="Message"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    sx={{ flex: 1 }}
                />
                <Button type="submit" variant="contained" disabled={!draft.trim()}>
                    Send
                </Button>
            </Box>
        </Box>
    );
}
`;export{e as default};