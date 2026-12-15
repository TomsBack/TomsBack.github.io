var e=`import { pick, seededRandom } from "../../data/d3-random";

/** Half-hour slots from 8:00 to 19:00. */
export const FIRST_HOUR = 8;
export const SLOT_COUNT = 22;
export const SLOT_MINUTES = 30;

export interface Room {
    id: string;
    name: string;
    floor: number;
    seats: number;
}

export interface Booking {
    id: string;
    room: string;
    title: string;
    owner: string;
    /** First slot, from 0. */
    start: number;
    /** Slots it covers. */
    length: number;
    /** \`yyyy-mm-dd\` of a one-off booking; a weekly one repeats on \`weekday\` from \`date\` on. */
    date: string;
    weekly: boolean;
}

/** One room as the grid shows it on one day: the booking over each slot. */
export interface RoomRow extends Room {
    slots: readonly (Booking | undefined)[];
    /** The selected booking, when it is in this room. */
    selected?: string;
    /** The booking a drag is placing here, and whether it clashes. */
    preview?: { start: number; length: number; conflict: boolean };
}

const ROOM_NAMES = [
    "Aster",
    "Birch",
    "Cedar",
    "Dune",
    "Elm",
    "Fern",
    "Grove",
    "Harbor",
    "Iris",
    "Juniper",
    "Kestrel",
    "Linden",
    "Maple",
    "Nova",
    "Orchid",
    "Pine",
    "Quartz",
    "Rowan",
    "Sage",
    "Tide",
];
const TITLES = [
    "Design review",
    "Weekly sync",
    "Hiring panel",
    "Budget check",
    "Customer call",
    "Planning",
    "Retro",
    "Onboarding",
    "Training",
    "Vendor demo",
    "All hands prep",
    "Interview",
];
const OWNERS = ["A. Novak", "B. Silva", "C. Meyer", "D. Lind", "E. Ricci", "F. Berg", "G. Kowal"];

export const ROOMS: readonly Room[] = ROOM_NAMES.map((name, i) => ({
    id: \`room-\${i + 1}\`,
    name,
    floor: 1 + Math.floor(i / 5),
    seats: [4, 6, 8, 10, 12, 16, 24][(i * 5) % 7],
}));

export const slotLabel = (slot: number): string => {
    const minutes = FIRST_HOUR * 60 + slot * SLOT_MINUTES;
    return \`\${Math.floor(minutes / 60)}:\${String(minutes % 60).padStart(2, "0")}\`;
};

export const timeRange = (start: number, length: number) =>
    \`\${slotLabel(start)} to \${slotLabel(start + length)}\`;

export const dayKey = (date: Date): string =>
    \`\${date.getFullYear()}-\${String(date.getMonth() + 1).padStart(2, "0")}-\${String(date.getDate()).padStart(2, "0")}\`;

export const parseDay = (key: string): Date => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
};

export const addDays = (key: string, days: number): string => {
    const date = parseDay(key);
    date.setDate(date.getDate() + days);
    return dayKey(date);
};

const weekday = (key: string) => parseDay(key).getDay();

const hash = (text: string) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
};

const generated = new Map<string, Booking[]>();

/** The seeded one-off bookings of a day: the same date gives the same bookings on every load. */
export const seededDay = (key: string): Booking[] => {
    const cached = generated.get(key);
    if (cached) return cached;
    const random = seededRandom(hash(key));
    const out: Booking[] = [];
    // Weekends stay quiet.
    const busy = weekday(key) % 6 === 0 ? 0.15 : 1;
    for (const room of ROOMS) {
        let slot = Math.floor(random() * 4);
        while (slot < SLOT_COUNT - 1) {
            if (random() > 0.45 * busy) {
                slot += 1 + Math.floor(random() * 3);
                continue;
            }
            const length = Math.min(1 + Math.floor(random() * 4), SLOT_COUNT - slot);
            out.push({
                id: \`\${key}-\${room.id}-\${slot}\`,
                room: room.id,
                title: pick(random, TITLES),
                owner: pick(random, OWNERS),
                start: slot,
                length,
                date: key,
                weekly: false,
            });
            slot += length + 1 + Math.floor(random() * 3);
        }
    }
    generated.set(key, out);
    return out;
};

/** Weekly series that start before \`today\`, placed where the seeded days leave room. */
export const seededSeries = (today: string): Booking[] => {
    const start = addDays(today, -14);
    const series: Booking[] = [
        { title: "Team standup", room: "room-3", start: 2, length: 1, day: 1 },
        { title: "Sales forecast", room: "room-7", start: 12, length: 2, day: 2 },
        { title: "Platform sync", room: "room-12", start: 4, length: 2, day: 3 },
        { title: "Book club", room: "room-18", start: 9, length: 2, day: 4 },
        { title: "Demo day", room: "room-1", start: 14, length: 3, day: 5 },
    ].map((s, i) => {
        // Moves the series' first date onto its weekday.
        const shift = (s.day - weekday(start) + 7) % 7;
        return {
            id: \`series-\${i + 1}\`,
            room: s.room,
            title: s.title,
            owner: OWNERS[i % OWNERS.length],
            start: s.start,
            length: s.length,
            date: addDays(start, shift),
            weekly: true,
        };
    });
    return series;
};

/** Whether \`b\` takes place on day \`key\`. */
export const onDay = (b: Booking, key: string) =>
    b.weekly ? key >= b.date && weekday(key) === weekday(b.date) : b.date === key;

export const overlaps = (
    a: { start: number; length: number },
    b: { start: number; length: number },
) => a.start < b.start + b.length && b.start < a.start + a.length;
`;export{e as default};