var e=`import { createContext, memo, use, type JSX } from "react";

import { dateColumn, textColumn, type GridColumnDef } from "../../../index";
import { type LogLine, traceHex } from "./logData";

/** The search as cells highlight it: a global, case-insensitive pattern, or null. */
export const HighlightContext = createContext<RegExp | null>(null);

/** What a trace link does: filters to the trace. */
export const TraceContext = createContext<(trace: number) => void>(() => {});

/** The search text as a highlight pattern; null when blank or not a valid pattern. */
export const highlightPattern = (text: string, regex: boolean): RegExp | null => {
    const t = text.trim();
    if (!t) return null;
    try {
        return new RegExp(regex ? t : t.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&"), "gi");
    } catch {
        return null;
    }
};

/** Text with each match in a \`mark\`. */
const Highlighted = memo(function Highlighted({ text }: { text: string }): JSX.Element {
    const pattern = use(HighlightContext);
    if (!pattern) return <>{text}</>;
    const parts: Array<string | JSX.Element> = [];
    let last = 0;
    pattern.lastIndex = 0;
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
        if (m[0] === "") {
            pattern.lastIndex++;
            continue;
        }
        if (m.index > last) parts.push(text.slice(last, m.index));
        parts.push(
            <mark key={m.index} className="log-hit">
                {m[0]}
            </mark>,
        );
        last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return <>{parts}</>;
});

const TraceLink = memo(function TraceLink({ trace }: { trace: number }): JSX.Element {
    const filter = use(TraceContext);
    return (
        <button
            type="button"
            tabIndex={-1}
            className="log-trace"
            title="Filter to this trace"
            onClick={(e) => {
                e.stopPropagation();
                filter(trace);
            }}
        >
            {traceHex(trace)}
        </button>
    );
});

export const columns: GridColumnDef<LogLine>[] = [
    {
        ...dateColumn<LogLine>("time", {
            size: 195,
            locale: "en-US",
            format: {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                fractionalSecondDigits: 3,
                hour12: false,
            },
        }),
        enableGlobalFilter: false,
    },
    textColumn<LogLine>("level", {
        size: 96,
        cell: (info) => {
            const level = info.getValue() as string;
            return <span className={\`log-level log-level-\${level}\`}>{level}</span>;
        },
    }),
    textColumn<LogLine>("service", { size: 100 }),
    textColumn<LogLine>("host", { size: 140 }),
    {
        ...textColumn<LogLine>("trace", {
            size: 150,
            cell: (info) => <TraceLink trace={info.getValue() as number} />,
        }),
        enableGlobalFilter: false,
    },
    textColumn<LogLine>("message", {
        size: 320,
        flex: 1,
        cell: (info) => <Highlighted text={info.getValue() as string} />,
    }),
];
`;export{e as default};