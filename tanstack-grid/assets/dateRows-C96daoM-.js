var e=`export interface DateRow<D> {
    id: number;
    name: string;
    hired: D;
    lastLogin: D;
}

const FIRST = ["Ada", "Alan", "Grace", "Linus", "Margaret", "Ken", "Barbara", "Dennis", "Frances"];
const LAST = ["Lovelace", "Turing", "Hopper", "Torvalds", "Hamilton", "Thompson", "Liskov"];
const DAY_MS = 86_400_000;

const random = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** \`n\` rows as \`Date\`s: hire days 2015 to 2024 at local midnight, logins in 2024 to the minute. */
export const makeDateRows = (n: number, seed = 7): DateRow<Date>[] => {
    const rand = random(seed);
    const loginStart = new Date(2024, 0, 1).getTime();
    return Array.from({ length: n }, (_, i) => {
        const hired = new Date(2015, 0, 1 + Math.floor(rand() * 3650));
        const minutes = Math.floor(rand() * 365 * 24 * 60);
        return {
            id: i + 1,
            name: \`\${FIRST[i % FIRST.length]} \${LAST[(i * 3) % LAST.length]}\`,
            hired,
            lastLogin: new Date(loginStart + minutes * 60_000 + (i % 3) * DAY_MS),
        };
    });
};
`;export{e as default};