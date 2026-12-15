var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Message {
    kind: "message";
    id: string;
    /** Position in the whole history: older messages have smaller numbers. */
    seq: number;
    author: string;
    text: string;
    at: number;
    mine: boolean;
    /** A picture that arrives after the text: width and height in px, and its color. */
    image?: { width: number; height: number; hue: number };
}

const PEOPLE = ["Mara", "Theo", "Ines", "Kofi", "Lin", "Ravi", "Sofia", "Jonas"];
export const ME = "Me";
const WORDS = (
    "build deploy review merge ticket release staging fix test flaky cache query index " +
    "dashboard metric alert latency rollout feature flag branch hotfix backlog sprint demo " +
    "design spec meeting lunch coffee weekend tomorrow later today thanks great agreed " +
    "maybe blocked done shipped looks good to me can you check the logs please"
).split(" ");

const params = new URLSearchParams(globalThis.location?.search ?? "");
// e2e: \`?history=N\` makes the history longer, past the 8,000,000 px body cap.
export const HISTORY = Number(params.get("history")) || 20_000;
// History ends before any real "now", so pushed messages open a new day.
const END = Date.UTC(2026, 10, 27, 16);
// Messages come in working-day bursts: minutes apart, with nights and weekends between days.
const gapAfter = (random: () => number) =>
    random() < 0.04 ? 14 * 3_600_000 + random() * 50 * 3_600_000 : 20_000 + random() * 600_000;

const sentence = (random: () => number) => {
    const long = random() < 0.15;
    const n = long ? 25 + Math.floor(random() * 50) : 3 + Math.floor(random() * 14);
    const words: string[] = [];
    for (let i = 0; i < n; i++) words.push(pick(random, WORDS));
    const text = words.join(" ");
    return text.charAt(0).toUpperCase() + text.slice(1) + (random() < 0.2 ? "?" : ".");
};

const message = (seq: number, at: number, random: () => number, author?: string): Message => {
    const who = author ?? (random() < 0.15 ? ME : pick(random, PEOPLE));
    return {
        kind: "message",
        id: \`m\${seq}\`,
        seq,
        author: who,
        text: sentence(random),
        at,
        mine: who === ME,
        image:
            random() < 0.08
                ? {
                      width: 160 + Math.floor(random() * 160),
                      height: 90 + Math.floor(random() * 110),
                      hue: Math.floor(random() * 360),
                  }
                : undefined,
    };
};

/** Seeded history, generated once in a few milliseconds. */
const buildHistory = (): Message[] => {
    const random = seededRandom(31);
    const out: Message[] = new Array(HISTORY);
    let at = END;
    for (let i = HISTORY - 1; i >= 0; i--) {
        out[i] = message(i, at, random);
        at -= gapAfter(random);
    }
    return out;
};

/**
 * A pretend chat backend: pages of history before a message (newest last), and new messages
 * pushed to subscribers.
 */
export class ChatServer {
    latencyMs = 400;
    private history = buildHistory();
    private random = seededRandom(77);
    private listeners = new Set<(m: Message) => void>();
    requests = 0;

    /** The newest \`limit\` messages: what the feed opens with. */
    async latest(limit: number): Promise<Message[]> {
        await this.wait();
        return this.history.slice(-limit);
    }

    /** Up to \`limit\` messages older than \`seq\`, oldest first; empty at the start of history. */
    async before(seq: number, limit: number): Promise<Message[]> {
        await this.wait();
        const end = this.history.findIndex((m) => m.seq >= seq);
        const stop = end < 0 ? this.history.length : end;
        return this.history.slice(Math.max(0, stop - limit), stop);
    }

    /** A message from someone else, as a push would bring it. */
    pushIncoming(): Message {
        const last = this.history[this.history.length - 1];
        const next = message(last.seq + 1, Math.max(Date.now(), last.at + 1000), this.random);
        const m = next.mine ? { ...next, author: PEOPLE[0], mine: false } : next;
        return this.add(m);
    }

    send(text: string): Message {
        const last = this.history[this.history.length - 1];
        const m: Message = {
            kind: "message",
            id: \`m\${last.seq + 1}\`,
            seq: last.seq + 1,
            author: ME,
            text,
            at: Math.max(Date.now(), last.at + 1000),
            mine: true,
        };
        return this.add(m);
    }

    subscribe(listener: (m: Message) => void): () => void {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    }

    private add(m: Message): Message {
        this.history.push(m);
        for (const l of this.listeners) l(m);
        return m;
    }

    private wait(): Promise<void> {
        this.requests++;
        return new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
}
`;export{e as default};