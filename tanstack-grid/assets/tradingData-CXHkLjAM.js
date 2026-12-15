var e=`import { pick, seededRandom } from "../../data/d3-random";

export type Signal = "Buy" | "Hold" | "Sell";

export interface Position {
    symbol: string;
    name: string;
    sector: string;
    price: number;
    /** Price at the open. */
    open: number;
    /** Percent since the open. */
    change: number;
    shares: number;
    /** \`price * shares\`. */
    value: number;
    /** Profit or loss since the open. */
    pnl: number;
    /** The last 30 prices, oldest first. */
    history: number[];
    signal: Signal;
    /** Analyst rating from 1 to 5. */
    rating: number;
    /** Update number of the last change; 0 before any. */
    tick: number;
    /** Last move: 1 up, -1 down. */
    direction: 1 | -1 | 0;
    /** \`performance.now()\` of the last move. */
    changedAt: number;
}

const SECTORS = ["Tech", "Energy", "Health", "Finance", "Retail", "Transport"];
const WORDS = ["Alpine", "Beacon", "Cedar", "Drift", "Echo", "Flint", "Grove", "Harbor"];
const KINDS = ["Systems", "Labs", "Holdings", "Motors", "Foods", "Energy", "Bank", "Logistics"];
const HISTORY = 30;

const signalOf = (change: number): Signal => (change > 1 ? "Buy" : change < -1 ? "Sell" : "Hold");

export function makePositions(count: number): Position[] {
    const random = seededRandom(42);
    return Array.from({ length: count }, (_, i) => {
        const word = WORDS[i % WORDS.length];
        const kind = KINDS[Math.floor(i / WORDS.length) % KINDS.length];
        const open = Math.round((10 + random() * 490) * 100) / 100;
        let price = open;
        const history = Array.from({ length: HISTORY }, () => {
            price = Math.round(price * (1 + (random() - 0.5) * 0.02) * 100) / 100;
            return price;
        });
        const shares = 10 * (1 + Math.floor(random() * 200));
        const change = ((price - open) / open) * 100;
        return {
            symbol: \`\${word.slice(0, 2).toUpperCase()}\${kind.slice(0, 2).toUpperCase()}\${i}\`,
            name: \`\${word} \${kind}\`,
            sector: pick(random, SECTORS),
            price,
            open,
            change,
            shares,
            value: price * shares,
            pnl: (price - open) * shares,
            history,
            signal: signalOf(change),
            rating: Math.round((1 + random() * 4) * 2) / 2,
            tick: 0,
            direction: 0,
            changedAt: 0,
        };
    });
}

/** Moves \`moves\` random positions by up to 1%; untouched positions keep their identity. */
export function stepPositions(
    positions: readonly Position[],
    random: () => number,
    tick: number,
    moves: number,
    now: number,
): Position[] {
    const next = positions.slice();
    for (let m = 0; m < moves; m++) {
        const i = Math.floor(random() * next.length);
        const p = next[i];
        const price = Math.max(
            0.01,
            Math.round(p.price * (1 + (random() - 0.5) * 0.02) * 100) / 100,
        );
        if (price === p.price) continue;
        const change = ((price - p.open) / p.open) * 100;
        next[i] = {
            ...p,
            price,
            change,
            value: price * p.shares,
            pnl: (price - p.open) * p.shares,
            history: [...p.history.slice(1 - HISTORY), price],
            signal: signalOf(change),
            tick,
            direction: price > p.price ? 1 : -1,
            changedAt: now,
        };
    }
    return next;
}

export interface Totals {
    value: number;
    pnl: number;
    up: number;
    down: number;
}

export function totalsOf(positions: readonly Position[]): Totals {
    const totals = { value: 0, pnl: 0, up: 0, down: 0 };
    for (const p of positions) {
        totals.value += p.value;
        totals.pnl += p.pnl;
        if (p.change > 0) totals.up++;
        else if (p.change < 0) totals.down++;
    }
    return totals;
}
`;export{e as default};