var e=`import { seededRandom } from "../../data/d3-random";

/** Ms between readings: 20 a second per sensor. */
export const TICK_MS = 50;

export interface SensorType {
    id: string;
    label: string;
    unit: string;
    base: number;
    spread: number;
    /** Readings above these are a warning, then an alarm. */
    warn: number;
    alarm: number;
    decimals: number;
}

export const SENSOR_TYPES: readonly SensorType[] = [
    {
        id: "temp",
        label: "Temperature",
        unit: "°C",
        base: 21,
        spread: 6,
        warn: 25,
        alarm: 27,
        decimals: 1,
    },
    {
        id: "hum",
        label: "Humidity",
        unit: "%",
        base: 45,
        spread: 18,
        warn: 68,
        alarm: 75,
        decimals: 0,
    },
    {
        id: "press",
        label: "Pressure",
        unit: "kPa",
        base: 101,
        spread: 2,
        warn: 103.2,
        alarm: 103.8,
        decimals: 1,
    },
    {
        id: "vib",
        label: "Vibration",
        unit: "mm/s",
        base: 2.2,
        spread: 2,
        warn: 4.5,
        alarm: 5.5,
        decimals: 2,
    },
    {
        id: "co2",
        label: "CO₂",
        unit: "ppm",
        base: 650,
        spread: 300,
        warn: 1000,
        alarm: 1200,
        decimals: 0,
    },
    {
        id: "power",
        label: "Power",
        unit: "kW",
        base: 12,
        spread: 8,
        warn: 21,
        alarm: 24,
        decimals: 1,
    },
];

export interface Sensor {
    /** Column id, such as \`temp-007\`. */
    id: string;
    /** Header text, such as \`T-007\`. */
    code: string;
    type: SensorType;
    /** Where it hangs, for the column search. */
    place: string;
    amp: number;
    /** Ticks per slow wave. */
    period: number;
    phase: number;
    noise: number;
    seed: number;
}

const PLACES = ["Hall A", "Hall B", "Hall C", "Roof", "Basement", "Lab", "Dock", "Office"];
const CODES: Record<string, string> = {
    temp: "T",
    hum: "H",
    press: "P",
    vib: "V",
    co2: "C",
    power: "W",
};

/** \`count\` sensors spread over the types, in type order. */
export function makeSensors(count: number): Sensor[] {
    const random = seededRandom(7);
    const out: Sensor[] = [];
    const perType = Math.ceil(count / SENSOR_TYPES.length);
    for (const type of SENSOR_TYPES) {
        for (let k = 1; k <= perType && out.length < count; k++) {
            const n = String(k).padStart(3, "0");
            out.push({
                id: \`\${type.id}-\${n}\`,
                code: \`\${CODES[type.id]}-\${n}\`,
                type,
                place: \`\${PLACES[Math.floor(random() * PLACES.length)]} \${1 + Math.floor(random() * 9)}\`,
                amp: type.spread * (0.3 + random() * 0.5),
                period: 2_000 + Math.floor(random() * 40_000),
                phase: random() * Math.PI * 2,
                noise: type.spread * (0.02 + random() * 0.08),
                seed: Math.floor(random() * 2 ** 31),
            });
        }
    }
    return out;
}

/** Uniform in [0, 1) from two integers: the same reading every time it is read. */
const hash = (a: number, b: number) => {
    let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
};

/** One sensor's reading at a tick: a slow wave, a fast ripple, noise and rare spikes. */
export const reading = (s: Sensor, tick: number): number => {
    const t = (tick / s.period) * Math.PI * 2 + s.phase;
    const spike = hash(s.seed, tick >>> 6) < 0.004 ? s.type.spread * 0.9 : 0;
    return (
        s.type.base +
        s.amp * Math.sin(t) +
        s.amp * 0.15 * Math.sin(t * 37) +
        s.noise * (hash(s.seed, tick) - 0.5) +
        spike
    );
};

// Readings a downsampled row averages: evenly spread over its span, so a row costs the same at any zoom.
const SAMPLES = 16;

/** The average over \`span\` ticks from \`tick\`, from up to 16 evenly spread readings. */
export const bucketReading = (s: Sensor, tick: number, span: number): number => {
    if (span === 1) return reading(s, tick);
    const n = Math.min(SAMPLES, span);
    const step = span / n;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += reading(s, tick + Math.floor(i * step));
    return sum / n;
};

/** One body row: \`span\` ticks from \`tick\`; 1 is a raw reading. */
export interface TimeRow {
    tick: number;
    span: number;
}

/** Rows of \`span\` ticks covering \`[from, to)\`; 1,000,000 raw rows build in about 20 ms. */
export const timeRows = (from: number, to: number, span: number): TimeRow[] => {
    const first = Math.ceil(from / span) * span;
    const out = new Array<TimeRow>(Math.max(0, Math.floor((to - first) / span)));
    for (let i = 0; i < out.length; i++) out[i] = { tick: first + i * span, span };
    return out;
};
`;export{e as default};