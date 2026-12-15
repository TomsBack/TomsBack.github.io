var e=`import { reading, TICK_MS, type Sensor } from "./sensorData";

/** Readings each sensor keeps for its sparkline: 3.2 s. */
export const RING = 64;

/**
 * The live readings: every sensor reports each 50 ms tick. Keeps the last 64 readings per sensor
 * in one typed array and tells listeners once per frame, however many ticks arrived.
 */
export class LiveFeed {
    /** The next tick to arrive. */
    tick: number;
    /** Changes once per frame with new readings. */
    version = 0;
    /** Readings delivered since the feed started. */
    delivered = 0;
    readonly values: Float32Array;
    private readonly listeners = new Set<() => void>();
    private readonly tickListeners = new Set<(from: number, to: number) => void>();
    private timer = 0;
    private frame = 0;
    private startedAt = 0;
    private startTick = 0;

    constructor(
        readonly sensors: readonly Sensor[],
        firstTick: number,
    ) {
        this.tick = firstTick;
        this.values = new Float32Array(sensors.length * RING);
        for (let t = firstTick - RING; t < firstTick; t++) this.write(t);
    }

    private write(tick: number) {
        const slot = ((tick % RING) + RING) % RING;
        const { sensors, values } = this;
        for (let i = 0; i < sensors.length; i++)
            values[i * RING + slot] = reading(sensors[i], tick);
    }

    /** The sensor's last \`RING\` readings, oldest first, into \`out\`. */
    history(index: number, out: Float32Array): Float32Array {
        const base = index * RING;
        for (let k = 0; k < RING; k++) out[k] = this.values[base + ((this.tick - RING + k) % RING)];
        return out;
    }

    latest(index: number): number {
        return this.values[index * RING + ((this.tick - 1) % RING)];
    }

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    getVersion = (): number => this.version;

    /** Called with the ticks \`[from, to)\` that arrived, once per frame. */
    onTicks(listener: (from: number, to: number) => void): () => void {
        this.tickListeners.add(listener);
        return () => this.tickListeners.delete(listener);
    }

    get running(): boolean {
        return this.timer !== 0;
    }

    start() {
        if (this.timer) return;
        this.startedAt = performance.now();
        this.startTick = this.tick;
        this.timer = window.setInterval(this.pull, TICK_MS);
    }

    stop() {
        window.clearInterval(this.timer);
        cancelAnimationFrame(this.frame);
        this.timer = this.frame = 0;
    }

    // Ticks follow the clock, so a late timer delivers every reading it missed.
    private pull = () => {
        const due = this.startTick + Math.floor((performance.now() - this.startedAt) / TICK_MS);
        if (due <= this.tick || this.frame) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = 0;
            const from = this.tick;
            const to = this.startTick + Math.floor((performance.now() - this.startedAt) / TICK_MS);
            for (let t = Math.max(from, to - RING); t < to; t++) this.write(t);
            this.tick = to;
            this.delivered += (to - from) * this.sensors.length;
            this.version++;
            for (const l of this.tickListeners) l(from, to);
            for (const l of this.listeners) l();
        });
    };
}
`;export{e as default};