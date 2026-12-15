var e=`import AttachFileIcon from "@mui/icons-material/AttachFile";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import { createContext, memo, use, type JSX } from "react";

import { textColumn, type GridColumnDef } from "../../../index";
import type { Mail } from "./mailServer";

/** Stars or unstars a thread. */
export const StarContext = createContext<(mail: Mail) => void>(() => {});

const time = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
});
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const full = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

/** "14:05" today, "Yesterday", "Mon" this week, "Mar 3" this year, else "Mar 3, 2025". */
export const relativeDate = (mail: Mail, now: number): string => {
    if (mail.bucket === "Today") return time.format(mail.at);
    if (mail.bucket === "Yesterday") return "Yesterday";
    if (mail.bucket === "This week") return weekday.format(mail.at);
    return new Date(mail.at).getFullYear() === new Date(now).getFullYear()
        ? monthDay.format(mail.at)
        : full.format(mail.at);
};

const Star = memo(function Star({ mail }: { mail: Mail }): JSX.Element | null {
    const toggle = use(StarContext);
    if (mail.kind !== "thread") return null;
    return (
        <button
            type="button"
            tabIndex={-1}
            className={mail.starred ? "mail-star on" : "mail-star"}
            aria-label={mail.starred ? "Starred" : "Not starred"}
            aria-pressed={mail.starred}
            onClick={(e) => {
                e.stopPropagation();
                toggle(mail);
            }}
        >
            {mail.starred ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}
        </button>
    );
});

export const mailColumns = (now: number): GridColumnDef<Mail>[] => [
    textColumn<Mail>("from", {
        size: 180,
        cell: (info) => {
            const m = info.row.original;
            return (
                <span className="tg-cell-text">
                    {m.from}
                    {m.kind === "thread" && m.count > 1 && (
                        <span className="mail-count"> {m.count}</span>
                    )}
                </span>
            );
        },
    }),
    {
        id: "starred",
        accessorKey: "starred",
        header: () => <StarBorderIcon fontSize="small" />,
        size: 44,
        enableSorting: false,
        enableColumnFilter: false,
        enableGlobalFilter: false,
        enableResizing: false,
        cell: (info) => <Star mail={info.row.original} />,
        meta: { title: "Starred" },
    },
    textColumn<Mail>("subject", {
        size: 360,
        minSize: 200,
        flex: 1,
        cell: (info) => {
            const m = info.row.original;
            return (
                <span className="tg-cell-text">
                    {m.kind === "thread" && <span className="mail-subject">{m.subject}</span>}
                    <span className="mail-snippet">{m.snippet}</span>
                </span>
            );
        },
    }),
    {
        ...textColumn<Mail>("labels", {
            size: 130,
            cell: (info) => (
                <span className="mail-labels">
                    {(info.getValue() as readonly string[]).map((l) => (
                        <span key={l} className={\`mail-label mail-label-\${l.toLowerCase()}\`}>
                            {l}
                        </span>
                    ))}
                </span>
            ),
        }),
        enableSorting: false,
    },
    {
        id: "attachment",
        accessorKey: "attachment",
        header: () => <AttachFileIcon fontSize="small" />,
        size: 44,
        enableSorting: false,
        enableColumnFilter: false,
        enableGlobalFilter: false,
        enableResizing: false,
        cell: (info) =>
            info.getValue() ? (
                <AttachFileIcon fontSize="small" aria-label="Attachment" color="action" />
            ) : null,
        meta: { title: "Attachment" },
    },
    textColumn<Mail>((m) => m.at, {
        id: "at",
        header: "Date",
        size: 140,
        enableGlobalFilter: false,
        cell: (info) => {
            const m = info.row.original;
            return (
                <span className="mail-date">
                    {m.bucketStart && <span className="mail-bucket-name">{m.bucket}</span>}
                    {relativeDate(m, now)}
                </span>
            );
        },
    }),
];
`;export{e as default};