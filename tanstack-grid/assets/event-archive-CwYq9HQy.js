var e=`import { Chip } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import {
    createServerDataSource,
    dateColumn,
    Grid,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type GridScrollEdges,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";
import { ArchiveServer, type ArchiveEvent, type LevelFilter } from "./archiveServer";

const server = new ArchiveServer();
const nf = new Intl.NumberFormat("en-US");
const FIRST_DAY = new Date(server.start);
const LAST_DAY = new Date();

const FEATURES = {
    pagination: false,
    sorting: false,
    columnFilters: false,
    grouping: false,
    groupingZone: false,
    quickFilter: true,
} as const;
const HIDDEN_BUTTONS = { reset: true };
const CURSOR_WINDOW = { maxRows: 1000, blockSize: 100 };

const columns: GridColumnDef<ArchiveEvent>[] = [
    dateColumn<ArchiveEvent>("time", {
        header: "Time",
        size: 190,
        locale: "en-US",
        format: {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
        },
    }),
    textColumn<ArchiveEvent>("level", { header: "Level", size: 90 }),
    textColumn<ArchiveEvent>("source", { header: "Source", size: 110 }),
    textColumn<ArchiveEvent>("message", { header: "Message", size: 340 }),
];

const LEVELS = [
    { value: "all", label: "All" },
    { value: "warn", label: "Warnings and errors" },
    { value: "error", label: "Errors" },
] as const;
const LIVE = [
    { value: "on", label: "On" },
    { value: "off", label: "Off" },
] as const;

export default function EventArchiveDemo(): JSX.Element {
    const api = useGridApiRef<ArchiveEvent>();
    const [level, setLevel] = useState<LevelFilter>("all");
    const [live, setLive] = useState<"on" | "off">("on");
    const [day, setDay] = useState<Date | null>(null);
    const [held, setHeld] = useState({ loaded: 0, sent: 0 });
    const atEndRef = useRef(true);

    // The chip reads the grid a few times a second: a demo readout, not a grid feature.
    useEffect(() => {
        const timer = setInterval(() => {
            const loaded = api.current?.table.getCoreRowModel().rows.length ?? 0;
            setHeld((old) =>
                old.loaded === loaded && old.sent === server.sent
                    ? old
                    : { loaded, sent: server.sent },
            );
        }, 250);
        return () => clearInterval(timer);
    }, [api]);

    // A new level is a new query: the grid reloads at the newest event.
    const dataSource = useMemo(
        () =>
            createServerDataSource<ArchiveEvent>({
                getRows: async () => ({ rows: [], rowCount: 0 }),
                getRowsAt: (request, { signal }) => server.rowsAt(request, level, signal),
                getRowId: (event) => String(event.id),
            }),
        [level],
    );

    useEffect(() => {
        if (live === "off") return;
        const timer = setInterval(() => {
            server.append(1 + Math.floor(Math.random() * 3));
            if (atEndRef.current) api.current?.refresh();
        }, 1500);
        return () => clearInterval(timer);
    }, [live, api]);

    const onEdges = useCallback((edges: GridScrollEdges) => {
        atEndRef.current = edges.atBottom;
    }, []);

    const jumpTo = (date: Date | null) => {
        setDay(date);
        if (!date || Number.isNaN(date.getTime())) return;
        const search = api.current?.table.atoms.globalFilter.get() ?? "";
        const id = server.firstFrom(date.getTime(), level, String(search ?? ""));
        if (id !== null) void api.current?.scrollToRow(String(id), { align: "start" });
    };

    return (
        <>
            <ControlBar>
                <DatePicker
                    label="Go to day"
                    value={day}
                    onChange={jumpTo}
                    minDate={FIRST_DAY}
                    maxDate={LAST_DAY}
                    slotProps={{ textField: { size: "small" } }}
                />
                <Choices label="Level" value={level} options={LEVELS} onChange={setLevel} />
                <Choices label="Live" value={live} options={LIVE} onChange={setLive} />
                <Chip
                    component="output"
                    aria-label="Rows in memory"
                    label={\`\${nf.format(held.loaded)} rows in memory, \${nf.format(held.sent)} read\`}
                />
            </ControlBar>
            <Grid
                apiRef={api}
                dataSource={dataSource}
                columns={columns}
                height={560}
                features={FEATURES}
                hideToolbarButtons={HIDDEN_BUTTONS}
                scrollAnchor="bottom"
                onScrollEdgeChange={onEdges}
                cursorWindow={CURSOR_WINDOW}
            />
        </>
    );
}
`;export{e as default};