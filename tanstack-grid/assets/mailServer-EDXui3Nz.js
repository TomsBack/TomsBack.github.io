var e=`import { pick, seededRandom } from "../../data/d3-random";

export const LABELS = ["Work", "Personal", "Travel", "Finance", "Updates", "Social"] as const;
export type Label = (typeof LABELS)[number];

/** A thread row (\`kind: "thread"\`, its latest message) or one message of an open thread. */
export interface Mail {
    id: string;
    kind: "thread" | "message";
    thread: number;
    from: string;
    email: string;
    subject: string;
    snippet: string;
    /** Ms since epoch. */
    at: number;
    unread: boolean;
    starred: boolean;
    attachment: boolean;
    labels: readonly Label[];
    /** Messages in the thread; 1 for a single message. */
    count: number;
    /** Child rows the thread opens to: its messages when there are 2 or more. */
    childrenCount: number;
    /** The relative date group: "Today", "Yesterday", "This week", "This month" or "Older". */
    bucket: string;
    /** The first row of its date group in the newest-first order. */
    bucketStart: boolean;
}

export interface ThreadMessage {
    id: number;
    from: string;
    email: string;
    at: number;
    body: string[];
    unread: boolean;
}

const FIRST = [
    "Ana",
    "Ben",
    "Chloe",
    "David",
    "Eva",
    "Filip",
    "Greta",
    "Hugo",
    "Iris",
    "Jonas",
    "Klara",
    "Liam",
    "Mia",
    "Noah",
    "Olga",
    "Petr",
];
const LAST = [
    "Novak",
    "Berg",
    "Silva",
    "Kowal",
    "Meyer",
    "Ricci",
    "Dvorak",
    "Lind",
    "Horvat",
    "Costa",
];
const SERVICES = [
    "Billing",
    "Travel desk",
    "Calendar",
    "Build bot",
    "Newsletter",
    "Security",
    "Payroll",
];
const TOPICS = [
    "Quarterly plan",
    "Invoice",
    "Flight to Lisbon",
    "Team offsite",
    "Release notes",
    "Design review",
    "Contract renewal",
    "Weekend hike",
    "Budget draft",
    "Hotel booking",
    "Password reset",
    "Interview loop",
    "Dinner on Friday",
    "Roadmap feedback",
    "Expense report",
    "Board meeting",
];
const SUFFIXES = ["", " update", " follow-up", " questions", " (final)", " next steps", " draft"];
const LINES = [
    "Attached is the latest version with the changes from Tuesday.",
    "Could you take a look before the end of the week?",
    "The numbers in section 3 still need a second pair of eyes.",
    "Booking is confirmed for two nights, breakfast included.",
    "Let me know which slot works and I will send an invite.",
    "We moved the deadline to the 15th to leave room for testing.",
    "Thanks for the quick reply, that settles it.",
    "Summary of the call is below, action items at the end.",
    "Your statement for this month is ready.",
    "Two approvals left, then it goes out to the whole team.",
];
const LABEL_BY_TOPIC: Label[] = [
    "Work",
    "Finance",
    "Travel",
    "Work",
    "Updates",
    "Work",
    "Finance",
    "Personal",
    "Finance",
    "Travel",
    "Updates",
    "Work",
    "Personal",
    "Work",
    "Finance",
    "Work",
];

const DAY = 86_400_000;

interface ThreadRec {
    id: number;
    topic: number;
    subject: string;
    messages: number[];
    labels: Label[];
    starred: boolean;
    archived: boolean;
    deleted: boolean;
}

/** Threads about four months old come hours apart; older ones keep that pace. */
const MAX_GAP_GROWTH = 100;

/** Day starts for the date groups, from the clock at creation. */
const bucketsFrom = (now: number) => {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const t = today.getTime();
    const weekStart = t - ((today.getDay() + 6) % 7) * DAY;
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
    return (at: number) =>
        at >= t
            ? "Today"
            : at >= t - DAY
              ? "Yesterday"
              : at >= weekStart
                ? "This week"
                : at >= monthStart
                  ? "This month"
                  : "Older";
};

export interface ServerQueryInput {
    search: string;
    sortField: string | null;
    desc: boolean;
    /** Opens one thread: its messages, oldest first. */
    thread: number | null;
    start: number;
    end: number;
}

/** What the search understands: free words plus from:, label:, is:unread, is:starred, has:attachment, in:archive. */
export interface ParsedSearch {
    words: string[];
    from: string[];
    labels: string[];
    unread: boolean;
    starred: boolean;
    attachment: boolean;
    archive: boolean;
}

export const parseSearch = (text: string): ParsedSearch => {
    const out: ParsedSearch = {
        words: [],
        from: [],
        labels: [],
        unread: false,
        starred: false,
        attachment: false,
        archive: false,
    };
    for (const raw of text.toLowerCase().match(/\\S+/g) ?? []) {
        const [op, ...rest] = raw.split(":");
        const value = rest.join(":");
        if (rest.length && value) {
            if (op === "from") out.from.push(value);
            else if (op === "label") out.labels.push(value);
            else if (op === "is" && value === "unread") out.unread = true;
            else if (op === "is" && value === "starred") out.starred = true;
            else if (op === "has" && value === "attachment") out.attachment = true;
            else if (op === "in" && value === "archive") out.archive = true;
            else out.words.push(raw);
        } else out.words.push(raw);
    }
    return out;
};

/**
 * A pretend mail backend holding every message in memory: threads at the top level, newest
 * first, and a thread's messages when it opens. Answers after a short delay, or fails while
 * \`failing\` is on.
 */
export class MailServer {
    readonly now: number;
    // Struct of arrays: 100k messages without 100k objects.
    private readonly msgThread: Int32Array;
    private readonly msgAt: Float64Array;
    private readonly msgFrom: Int32Array;
    private readonly msgLine: Int32Array;
    private readonly msgAttachment: Uint8Array;
    private readonly msgUnread: Uint8Array;
    private readonly people: { name: string; email: string }[];
    private readonly threads: ThreadRec[];
    private readonly bucket: (at: number) => string;
    private version = 0;
    private cache: { key: string; ids: Int32Array } | null = null;
    private readonly listeners = new Set<() => void>();
    latencyMs = 180;
    failing = false;
    requests = 0;

    constructor(messages: number, now = Date.now()) {
        this.now = now;
        this.bucket = bucketsFrom(now);
        const random = seededRandom(11);
        this.people = [
            ...FIRST.flatMap((f) =>
                LAST.map((l) => ({
                    name: \`\${f} \${l}\`,
                    email: \`\${f}.\${l}@example.com\`.toLowerCase(),
                })),
            ),
            ...SERVICES.map((s) => ({
                name: s,
                email: \`\${s.replace(/\\s+/g, "").toLowerCase()}@example.com\`,
            })),
        ];
        this.msgThread = new Int32Array(messages);
        this.msgAt = new Float64Array(messages);
        this.msgFrom = new Int32Array(messages);
        this.msgLine = new Int32Array(messages);
        this.msgAttachment = new Uint8Array(messages);
        this.msgUnread = new Uint8Array(messages);
        this.threads = [];
        // Threads newest first: the gap to the next older one grows with age.
        let at = now - 5 * 60_000;
        let m = 0;
        while (m < messages) {
            const topic = Math.floor(random() * TOPICS.length);
            const size = Math.min(
                messages - m,
                random() < 0.55 ? 1 : 2 + Math.floor(random() ** 2 * 7),
            );
            const thread: ThreadRec = {
                id: this.threads.length,
                topic,
                subject: TOPICS[topic] + pick(random, SUFFIXES),
                messages: [],
                labels: [
                    ...new Set([
                        LABEL_BY_TOPIC[topic],
                        ...(random() < 0.15 ? [pick(random, LABELS)] : []),
                    ]),
                ],
                starred: random() < 0.04,
                archived: false,
                deleted: false,
            };
            const age = (now - at) / DAY;
            const unreadChance = age < 2 ? 0.6 : age < 14 ? 0.15 : 0.01;
            // The thread's latest message is at \`at\`; earlier ones go back from it.
            let t = at;
            for (let k = size - 1; k >= 0; k--) {
                const id = m + k;
                this.msgThread[id] = thread.id;
                this.msgAt[id] = t;
                this.msgFrom[id] = Math.floor(random() * this.people.length);
                this.msgLine[id] = Math.floor(random() * LINES.length);
                this.msgAttachment[id] = random() < 0.15 ? 1 : 0;
                this.msgUnread[id] = random() < unreadChance ? 1 : 0;
                t -= Math.floor((0.2 + random() * 20) * 3_600_000);
            }
            for (let k = 0; k < size; k++) thread.messages.push(m + k);
            thread.messages.sort((a, b) => this.msgAt[a] - this.msgAt[b]);
            this.threads.push(thread);
            m += size;
            // Capped: uncapped, the gap compounds past the last valid Date long before 100k messages.
            at -= Math.floor((1 + random() * 6) * 60_000 * Math.min(1 + age * 0.9, MAX_GAP_GROWTH));
        }
    }

    get messageCount(): number {
        return this.msgAt.length;
    }

    get threadCount(): number {
        return this.threads.length;
    }

    setFailing(on: boolean) {
        this.failing = on;
    }

    private countsCache: { version: number; value: ReturnType<MailServer["counts"]> } | null = null;
    /** \`counts()\`, the same object until the next change. */
    getCounts = () => {
        if (this.countsCache?.version !== this.version)
            this.countsCache = { version: this.version, value: this.counts() };
        return this.countsCache.value;
    };

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };
    getVersion = () => this.version;

    private changed() {
        this.version++;
        this.cache = null;
        for (const l of this.listeners) l();
    }

    private latest(t: ThreadRec) {
        return t.messages[t.messages.length - 1];
    }

    private threadUnread(t: ThreadRec) {
        for (const m of t.messages) if (this.msgUnread[m]) return true;
        return false;
    }

    private threadAttachment(t: ThreadRec) {
        for (const m of t.messages) if (this.msgAttachment[m]) return true;
        return false;
    }

    private matches(t: ThreadRec, q: ParsedSearch): boolean {
        if (t.deleted || t.archived !== q.archive) return false;
        if (q.unread && !this.threadUnread(t)) return false;
        if (q.starred && !t.starred) return false;
        if (q.attachment && !this.threadAttachment(t)) return false;
        for (const l of q.labels) if (!t.labels.some((x) => x.toLowerCase() === l)) return false;
        if (q.from.length) {
            const ok = t.messages.some((m) => {
                const p = this.people[this.msgFrom[m]];
                const name = p.name.toLowerCase();
                return q.from.every((f) => name.includes(f) || p.email.includes(f));
            });
            if (!ok) return false;
        }
        if (q.words.length) {
            const p = this.people[this.msgFrom[this.latest(t)]];
            const text =
                \`\${t.subject} \${p.name} \${LINES[this.msgLine[this.latest(t)]]}\`.toLowerCase();
            for (const w of q.words) if (!text.includes(w)) return false;
        }
        return true;
    }

    /** Thread ids passing \`search\`, in the given order; cached per query until a change. */
    private threadIds(search: string, sortField: string | null, desc: boolean): Int32Array {
        const key = \`\${search}\\u0000\${sortField}\\u0000\${desc}\`;
        if (this.cache?.key === key) return this.cache.ids;
        const q = parseSearch(search);
        const plain =
            !q.words.length &&
            !q.from.length &&
            !q.labels.length &&
            !q.unread &&
            !q.starred &&
            !q.attachment &&
            !q.archive;
        let ids: number[] = [];
        for (const t of this.threads)
            if (plain ? !t.deleted && !t.archived : this.matches(t, q)) ids.push(t.id);
        if (sortField && sortField !== "at") {
            const keyOf = (id: number): string | number => {
                const t = this.threads[id];
                if (sortField === "from") return this.people[this.msgFrom[this.latest(t)]].name;
                if (sortField === "subject") return t.subject;
                if (sortField === "count") return t.messages.length;
                return 0;
            };
            const keys = new Map(ids.map((id) => [id, keyOf(id)]));
            ids.sort((a, b) => {
                const x = keys.get(a)!;
                const y = keys.get(b)!;
                const c =
                    typeof x === "number" ? x - (y as number) : String(x).localeCompare(String(y));
                return (desc ? -c : c) || a - b;
            });
        } else if (sortField === "at" && !desc) ids = ids.reverse();
        const out = Int32Array.from(ids);
        this.cache = { key, ids: out };
        return out;
    }

    private threadRow(t: ThreadRec, newestFirst: boolean, prev: ThreadRec | undefined): Mail {
        const last = this.latest(t);
        const p = this.people[this.msgFrom[last]];
        const bucket = this.bucket(this.msgAt[last]);
        return {
            id: \`t\${t.id}\`,
            kind: "thread",
            thread: t.id,
            from: p.name,
            email: p.email,
            subject: t.subject,
            snippet: LINES[this.msgLine[last]],
            at: this.msgAt[last],
            unread: this.threadUnread(t),
            starred: t.starred,
            attachment: this.threadAttachment(t),
            labels: t.labels,
            count: t.messages.length,
            childrenCount: t.messages.length > 1 ? t.messages.length : 0,
            bucket,
            bucketStart:
                newestFirst && (!prev || this.bucket(this.msgAt[this.latest(prev)]) !== bucket),
        };
    }

    private messageRow(t: ThreadRec, m: number): Mail {
        const p = this.people[this.msgFrom[m]];
        return {
            id: \`m\${m}\`,
            kind: "message",
            thread: t.id,
            from: p.name,
            email: p.email,
            subject: t.subject,
            snippet: LINES[this.msgLine[m]],
            at: this.msgAt[m],
            unread: !!this.msgUnread[m],
            starred: t.starred,
            attachment: !!this.msgAttachment[m],
            labels: t.labels,
            count: 1,
            childrenCount: 0,
            bucket: this.bucket(this.msgAt[m]),
            bucketStart: false,
        };
    }

    /** One window of rows. \`rowCount\` is -1 while rows remain past the window: the list grows as it scrolls. */
    async rows(
        input: ServerQueryInput,
        signal: AbortSignal,
    ): Promise<{ rows: Mail[]; rowCount: number }> {
        this.requests++;
        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, this.latencyMs);
            signal.addEventListener("abort", () => {
                clearTimeout(timer);
                reject(signal.reason);
            });
        });
        if (this.failing) throw new Error("Mail server unavailable (HTTP 503)");
        if (input.thread !== null) {
            const t = this.threads[input.thread];
            const rows = t.messages.map((m) => this.messageRow(t, m));
            return { rows: rows.slice(input.start, input.end), rowCount: rows.length };
        }
        const ids = this.threadIds(input.search, input.sortField, input.desc);
        const newestFirst = !input.sortField || (input.sortField === "at" && input.desc);
        const end = Math.min(input.end, ids.length);
        const rows: Mail[] = [];
        for (let i = input.start; i < end; i++)
            rows.push(
                this.threadRow(
                    this.threads[ids[i]],
                    newestFirst,
                    i > 0 ? this.threads[ids[i - 1]] : undefined,
                ),
            );
        return { rows, rowCount: end < ids.length ? -1 : ids.length };
    }

    /** Every thread id a selection model covers under \`search\`. */
    private covered(
        model: { type: "include" | "exclude"; ids: readonly string[] },
        search: string,
    ): number[] {
        const ids = new Set(model.ids.map((id) => Number(id.slice(1))));
        if (model.type === "include") return [...ids];
        return [...this.threadIds(search, null, true)].filter((id) => !ids.has(id));
    }

    /** Applies an action to the threads of a selection; returns how many it changed. */
    apply(
        action: "archive" | "delete" | "read" | "unread" | "star" | "unstar",
        model: { type: "include" | "exclude"; ids: readonly string[] },
        search: string,
    ): number {
        const ids = this.covered(model, search);
        for (const id of ids) {
            const t = this.threads[id];
            if (!t) continue;
            if (action === "archive") t.archived = true;
            else if (action === "delete") t.deleted = true;
            else if (action === "star" || action === "unstar") t.starred = action === "star";
            else if (action === "read") for (const m of t.messages) this.msgUnread[m] = 0;
            else this.msgUnread[this.latest(t)] = 1;
        }
        this.changed();
        return ids.length;
    }

    /** Puts threads back as they were before \`apply\` archived or deleted them. */
    restore(ids: readonly number[]) {
        for (const id of ids) {
            const t = this.threads[id];
            if (t) t.archived = t.deleted = false;
        }
        this.changed();
    }

    /** A thread's messages for the reading pane, oldest first. */
    thread(id: number): {
        subject: string;
        labels: readonly Label[];
        starred: boolean;
        messages: ThreadMessage[];
    } | null {
        const t = this.threads[id];
        if (!t) return null;
        return {
            subject: t.subject,
            labels: t.labels,
            starred: t.starred,
            messages: t.messages.map((m) => {
                const p = this.people[this.msgFrom[m]];
                const line = this.msgLine[m];
                return {
                    id: m,
                    from: p.name,
                    email: p.email,
                    at: this.msgAt[m],
                    unread: !!this.msgUnread[m],
                    body: [
                        LINES[line],
                        LINES[(line + 3) % LINES.length],
                        LINES[(line + 7) % LINES.length],
                    ],
                };
            }),
        };
    }

    /** Threads per label and unread threads, in the inbox (not archived or deleted). */
    counts(): {
        inbox: number;
        unread: number;
        starred: number;
        archive: number;
        labels: Record<Label, number>;
    } {
        const labels = Object.fromEntries(LABELS.map((l) => [l, 0])) as Record<Label, number>;
        let inbox = 0;
        let unread = 0;
        let starred = 0;
        let archive = 0;
        for (const t of this.threads) {
            if (t.deleted) continue;
            if (t.archived) {
                archive++;
                continue;
            }
            inbox++;
            if (t.starred) starred++;
            if (this.threadUnread(t)) unread++;
            for (const l of t.labels) labels[l]++;
        }
        return { inbox, unread, starred, archive, labels };
    }
}
`;export{e as default};