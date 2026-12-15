var e=`import type { Message } from "./chatServer";

export interface DayRow {
    kind: "day";
    id: string;
    at: number;
}
export interface UnreadRow {
    kind: "unread";
    id: "unread";
}
export type FeedRow = Message | DayRow | UnreadRow;

const UNREAD: UnreadRow = { kind: "unread", id: "unread" };
const dayKey = (at: number) => new Date(at).toISOString().slice(0, 10);

/**
 * Messages with a day line before each day's first message and the unread line before
 * \`firstUnread\`. A day line is named after the message it opens, so older messages of the same
 * day make a new one; kept lines keep their objects and never render again.
 */
export function feedRows(
    messages: readonly Message[],
    firstUnread: string | null,
    days: Map<string, DayRow>,
): FeedRow[] {
    const out: FeedRow[] = [];
    let last = "";
    for (const m of messages) {
        const key = dayKey(m.at);
        if (key !== last) {
            last = key;
            let day = days.get(m.id);
            if (!day) {
                day = { kind: "day", id: \`day-\${m.id}\`, at: Date.parse(key) };
                days.set(m.id, day);
            }
            out.push(day);
        }
        if (m.id === firstUnread) out.push(UNREAD);
        out.push(m);
    }
    return out;
}
`;export{e as default};