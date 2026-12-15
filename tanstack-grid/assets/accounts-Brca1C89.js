var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Account {
    id: number;
    name: string;
    accountNumber: bigint;
    tags: string[];
    city: string;
    balance: number;
    opened: Date;
    notes: string;
}

export const TAGS = ["VIP", "Enterprise", "Partner", "New", "Churn risk", "Overdue", "Newsletter"];

const HEAD = ["Bel", "Cor", "Dun", "El", "Fair", "Glen", "Har", "Ivy", "Kings", "Lake"];
const MID = ["a", "e", "o", "an", "en", "ar", "or", "is", "us", "ow"];
const TAIL = ["ford", "ton", "ville", "burg", "field", "mouth", "dale", "port", "wick", "ham"];
const COUNTRIES = ["US", "CA", "GB", "IE", "DE", "AT", "CZ", "PL", "FR", "NL"];
const PRE = ["", "North ", "South ", "East ", "West ", "Old ", "New ", "Upper ", "Lower ", "Port "];

/** 100,000 distinct towns: each index gives one name, so the list is the same on every load. */
export const CITIES: readonly string[] = Array.from({ length: 100_000 }, (_, i) => {
    const town = HEAD[i % 10] + MID[Math.floor(i / 10) % 10] + TAIL[Math.floor(i / 100) % 10];
    return \`\${PRE[Math.floor(i / 10_000)]}\${town}, \${COUNTRIES[Math.floor(i / 1000) % 10]}\`;
});

const FIRST = ["Northwind", "Bluebird", "Kestrel", "Juniper", "Atlas", "Copper", "Meridian"];
const SECOND = ["Foods", "Labs", "Logistics", "Studio", "Health", "Energy", "Partners", "Bank"];
const NOTES = [
    "Prefers invoices by mail.\\nCall before the 10th of each month.",
    "Asked for a volume discount on the next renewal. Waiting for their procurement team to confirm the numbers for next year.",
    "",
    "Moved to the new office in March.",
    "",
    "Key contact left the company; the new one is still to be introduced.\\nDo not send the newsletter until then.",
];

// Account numbers past 2^53: a Number would round the last digits.
const FIRST_ACCOUNT = 4_000_000_000_000_000_000n;

export function makeAccounts(count: number): Account[] {
    const random = seededRandom(2026);
    return Array.from({ length: count }, (_, i) => ({
        id: i + 1,
        name: \`\${pick(random, FIRST)} \${pick(random, SECOND)} \${i + 1}\`,
        accountNumber: FIRST_ACCOUNT + BigInt(Math.floor(random() * 1e9)) * 1_000_003n + BigInt(i),
        tags: TAGS.filter(() => random() < 0.18),
        city: CITIES[Math.floor(random() * CITIES.length)],
        balance: Math.round((random() * 2 - 0.3) * 250_000) / 100,
        opened: new Date(
            2015 + Math.floor(random() * 11),
            Math.floor(random() * 12),
            1 + Math.floor(random() * 28),
        ),
        notes: NOTES[i % NOTES.length],
    }));
}

/** A small CSV to paste over: numbers, TRUE and FALSE, ISO dates and a long text. */
export const SAMPLE_CSV = \`Product,Price,In stock,Launched,Rating,Description
Espresso machine,349.00,TRUE,2024-03-14,4.6,"Dual boiler, PID control and a steam wand that froths milk in seconds. Comes with two baskets, a tamper and a cleaning kit for the group head."
Burr grinder,129.50,TRUE,2023-11-02,4.4,Forty grind steps from espresso to cold brew.
Milk jug,18.90,FALSE,2022-06-21,4.1,Steel jug with a pour spout.
Scale with timer,45.00,TRUE,2025-01-09,4.8,"Reads to 0.1 g and starts its timer with the first drop. Charges over USB-C and keeps going for about a month of daily brewing."
Descaler,9.99,FALSE,2021-09-30,3.9,Citric acid powder for four cycles.
\`;
`;export{e as default};