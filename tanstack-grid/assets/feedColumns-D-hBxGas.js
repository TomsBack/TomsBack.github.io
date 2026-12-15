var e=`import { memo, useEffect, useState, type JSX } from "react";

import type { GridColumnDef } from "../../../index";
import type { Message } from "./chatServer";
import type { FeedRow } from "./feedRows";

const time = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
});
const day = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
});

/** A gradient picture as an SVG data URL: real image bytes, no network. */
const pictureOf = ({ width, height, hue }: { width: number; height: number; hue: number }) =>
    "data:image/svg+xml," +
    encodeURIComponent(
        \`<svg xmlns="http://www.w3.org/2000/svg" width="\${width}" height="\${height}">\` +
            \`<linearGradient id="g" x2="1" y2="1"><stop stop-color="hsl(\${hue} 70% 55%)"/>\` +
            \`<stop offset="1" stop-color="hsl(\${(hue + 60) % 360} 70% 40%)"/></linearGradient>\` +
            \`<rect width="100%" height="100%" fill="url(#g)"/></svg>\`,
    );

// Pictures already fetched show at once when their row mounts again.
const fetched = new Set<string>();

/** A picture that arrives a moment after its message, growing the row. */
const LatePicture = memo(function LatePicture({ message }: { message: Message }): JSX.Element {
    const image = message.image!;
    const [loaded, setLoaded] = useState(() => fetched.has(message.id));
    useEffect(() => {
        if (loaded) return;
        // The pretend network: 300 ms to 1.5 s per picture.
        const timer = setTimeout(
            () => {
                fetched.add(message.id);
                setLoaded(true);
            },
            300 + (message.seq % 7) * 200,
        );
        return () => clearTimeout(timer);
    }, [loaded, message]);
    return loaded ? (
        <img
            className="chat-picture"
            alt={\`Shared by \${message.author}\`}
            width={image.width}
            height={image.height}
            src={pictureOf(image)}
        />
    ) : (
        <span className="chat-picture-wait">Loading picture</span>
    );
});

const span = (row: FeedRow) => (row.kind === "message" ? 1 : 3);

export const feedColumns: GridColumnDef<FeedRow>[] = [
    {
        id: "time",
        header: "Time",
        size: 72,
        accessorFn: (row) => (row.kind === "message" ? row.at : null),
        meta: { colSpan: ({ row }) => span(row) },
        cell: (info) => {
            const row = info.row.original;
            if (row.kind === "day") return <span className="chat-day">{day.format(row.at)}</span>;
            if (row.kind === "unread") return <span className="chat-unread">New messages</span>;
            return <span className="chat-time">{time.format(row.at)}</span>;
        },
    },
    {
        id: "author",
        header: "From",
        size: 100,
        accessorFn: (row) => (row.kind === "message" ? row.author : ""),
        cell: (info) => {
            const row = info.row.original;
            return row.kind === "message" ? (
                <span className={row.mine ? "chat-author mine" : "chat-author"}>{row.author}</span>
            ) : null;
        },
    },
    {
        id: "text",
        header: "Message",
        size: 600,
        maxSize: 4000,
        meta: { flex: 1 },
        accessorFn: (row) => (row.kind === "message" ? row.text : ""),
        cell: (info) => {
            const row = info.row.original;
            if (row.kind !== "message") return null;
            return (
                <span className="chat-text">
                    {row.text}
                    {row.image && <LatePicture message={row} />}
                </span>
            );
        },
    },
];
`;export{e as default};