var e=`import { seededRandom } from "../../data/d3-random";

export type Currency = "CZK" | "EUR" | "USD";

export const CATEGORIES = [
    "Income",
    "Housing",
    "Groceries",
    "Food",
    "Transport",
    "Utilities",
    "Subscriptions",
    "Shopping",
    "Health",
    "Travel",
    "Transfers",
    "Uncategorized",
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Account {
    id: string;
    currency: Currency;
    opening: number;
}

export const ACCOUNTS: readonly Account[] = [
    { id: "Checking", currency: "CZK", opening: 48_000 },
    { id: "Savings", currency: "CZK", opening: 210_000 },
    { id: "Credit card", currency: "CZK", opening: 0 },
    { id: "Euro account", currency: "EUR", opening: 1_800 },
    { id: "Travel card", currency: "USD", opening: 600 },
];
const ACCOUNT_BY_ID = new Map(ACCOUNTS.map((a) => [a.id, a]));
export const currencyOf = (account: string): Currency =>
    ACCOUNT_BY_ID.get(account)?.currency ?? "CZK";

/** CZK per unit; the ledger's totals are in CZK. */
export const RATES: Record<Currency, number> = { CZK: 1, EUR: 25.2, USD: 23.1 };

export interface Txn {
    id: string;
    date: Date;
    /** \`yyyy-mm\`, the month group. */
    month: string;
    account: string;
    currency: Currency;
    payee: string;
    category: Category;
    /** Signed, in the account's currency. */
    amount: number;
    /** \`amount\` in CZK. */
    base: number;
    /** The account's balance after this transaction; split parts have none. */
    balance: number | undefined;
    reconciled: boolean;
    recurring: boolean;
    memo: string;
    /** Set on split parts: the transaction they belong to. */
    parentId?: string;
    splits?: Txn[];
}

export interface Rule {
    id: string;
    contains: string;
    category: Category;
}

export const DEFAULT_RULES: readonly Rule[] = [
    { id: "r1", contains: "COFFEE", category: "Food" },
    { id: "r2", contains: "BISTRO", category: "Food" },
    { id: "r3", contains: "MARKET", category: "Groceries" },
    { id: "r4", contains: "SUPERMARKET", category: "Groceries" },
    { id: "r5", contains: "TRANSIT", category: "Transport" },
    { id: "r6", contains: "FUEL", category: "Transport" },
    { id: "r7", contains: "POWER", category: "Utilities" },
    { id: "r8", contains: "WATER", category: "Utilities" },
    { id: "r9", contains: "STREAM", category: "Subscriptions" },
    { id: "r10", contains: "PHARMACY", category: "Health" },
    { id: "r11", contains: "SALARY", category: "Income" },
    { id: "r12", contains: "RENT", category: "Housing" },
    { id: "r13", contains: "TRANSFER", category: "Transfers" },
    { id: "r14", contains: "HOTEL", category: "Travel" },
    { id: "r15", contains: "AIRLINE", category: "Travel" },
    { id: "r16", contains: "TECH SHOP", category: "Shopping" },
    { id: "r17", contains: "HOME STORE", category: "Shopping" },
    { id: "r18", contains: "PIZZA", category: "Food" },
];

/** The first rule whose text the payee contains, case-insensitive; else the fallback. */
export const categorize = (
    payee: string,
    rules: readonly Rule[],
    fallback: Category = "Uncategorized",
): Category => {
    const upper = payee.toUpperCase();
    for (const rule of rules) {
        if (rule.contains && upper.includes(rule.contains.toUpperCase())) return rule.category;
    }
    return fallback;
};

/** Budget per month in CZK, by category; positive is money out. */
export const BUDGETS: Partial<Record<Category, number>> = {
    Housing: 18_500,
    Groceries: 30_000,
    Food: 20_000,
    Transport: 4_000,
    Utilities: 3_000,
    Subscriptions: 1_000,
    Shopping: 26_000,
    Health: 2_000,
    Travel: 6_000,
};

interface Template {
    payees: readonly string[];
    min: number;
    max: number;
    /** Per day. */
    rate: number;
    account: string;
    /** Left to the rules when absent, so new rules can change them. */
    category?: Category;
}

const DAILY: readonly Template[] = [
    {
        payees: ["CORNER COFFEE", "COFFEE BAR NOVA", "BEAN COFFEE CO"],
        min: 55,
        max: 130,
        rate: 0.42,
        account: "Credit card",
    },
    {
        payees: ["CITY MARKET", "FRESH SUPERMARKET", "GREEN MARKET HALL"],
        min: 120,
        max: 600,
        rate: 0.42,
        account: "Checking",
    },
    {
        payees: ["BISTRO PARK", "NOODLE BISTRO", "PIZZA STUDIO"],
        min: 150,
        max: 450,
        rate: 0.25,
        account: "Credit card",
    },
    {
        payees: ["CITY TRANSIT", "FUEL STATION 24"],
        min: 24,
        max: 100,
        rate: 0.5,
        account: "Checking",
    },
    {
        payees: ["HOME STORE", "BOOK CORNER", "TECH SHOP", "SPORT OUTLET"],
        min: 150,
        max: 1_100,
        rate: 0.25,
        account: "Credit card",
    },
    {
        payees: ["PHARMACY PLUS", "DENTAL CLINIC"],
        min: 90,
        max: 700,
        rate: 0.05,
        account: "Checking",
    },
    { payees: ["CASH ATM", "PARKING ZONE"], min: 40, max: 200, rate: 0.25, account: "Checking" },
    {
        payees: ["CAFE LUNA", "HOTEL RIVIERA", "MARKET LYON"],
        min: 4,
        max: 160,
        rate: 0.06,
        account: "Euro account",
    },
    {
        payees: ["AIRLINE TICKETS", "HOTEL MIDTOWN", "TRANSIT NYC", "COFFEE DOWNTOWN"],
        min: 3,
        max: 260,
        rate: 0.03,
        account: "Travel card",
    },
];
/** Draws per template per day: about 16 transactions a day in all. */
const DRAWS = 6;

const MONTHLY: readonly { payee: string; day: number; amount: number; account: string }[] = [
    { payee: "SALARY ACME LTD", day: 10, amount: 62_000, account: "Checking" },
    { payee: "SALARY NORTHWIND", day: 12, amount: 60_000, account: "Checking" },
    { payee: "CARD TOP UP", day: 2, amount: 700, account: "Travel card" },
    { payee: "RENT FLAT 12", day: 1, amount: -18_500, account: "Checking" },
    { payee: "POWER GRID CO", day: 15, amount: -1_850, account: "Checking" },
    { payee: "WATER WORKS", day: 18, amount: -640, account: "Checking" },
    { payee: "STREAM PLUS", day: 5, amount: -259, account: "Credit card" },
    { payee: "MUSIC STREAM", day: 7, amount: -169, account: "Credit card" },
    { payee: "MOBILE NET", day: 20, amount: -499, account: "Checking" },
    { payee: "TRANSFER TO SAVINGS", day: 11, amount: -8_000, account: "Checking" },
    { payee: "TRANSFER FROM CHECKING", day: 11, amount: 8_000, account: "Savings" },
    { payee: "CARD PAYMENT", day: 25, amount: -48_000, account: "Checking" },
    { payee: "CARD PAYMENT RECEIVED", day: 25, amount: 48_000, account: "Credit card" },
    { payee: "INTEREST", day: 28, amount: 140, account: "Savings" },
    { payee: "CLIENT INVOICE", day: 3, amount: 1_000, account: "Euro account" },
];

const SPLIT_PARTS: readonly Category[] = ["Groceries", "Shopping", "Health", "Food"];

export const monthKey = (date: Date) =>
    \`\${date.getFullYear()}-\${String(date.getMonth() + 1).padStart(2, "0")}\`;

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface LedgerData {
    txns: Txn[];
    /** Last transaction day, the ledger's "today". */
    today: Date;
}

/** Five years of transactions, about 30k, the same every load. */
export function makeLedger(rules: readonly Rule[] = DEFAULT_RULES): LedgerData {
    const random = seededRandom(2024);
    const out: Txn[] = [];
    const start = new Date(2021, 0, 1);
    const days = 5 * 365 + 1;
    let next = 0;
    const add = (
        day: Date,
        account: string,
        payee: string,
        amount: number,
        recurring: boolean,
        category?: Category,
    ): Txn => {
        const currency = currencyOf(account);
        const t: Txn = {
            id: \`t\${++next}\`,
            date: day,
            month: monthKey(day),
            account,
            currency,
            payee,
            category: category ?? categorize(payee, rules),
            amount,
            base: round2(amount * RATES[currency]),
            balance: undefined,
            reconciled: false,
            recurring,
            memo: "",
        };
        out.push(t);
        return t;
    };
    for (let d = 0; d < days; d++) {
        const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d, 9);
        for (const m of MONTHLY) {
            if (day.getDate() === m.day) add(day, m.account, m.payee, m.amount, true);
        }
        for (const t of DAILY) {
            for (let k = 0; k < DRAWS; k++) {
                if (random() >= t.rate) continue;
                const payee = t.payees[Math.floor(random() * t.payees.length)];
                const amount = -round2(t.min + random() * (t.max - t.min));
                const txn = add(day, t.account, payee, amount, false, t.category);
                if (t.account === "Checking" && payee.includes("MARKET") && random() < 0.08)
                    splitInto(txn, random);
            }
        }
    }
    const today = out[out.length - 1].date;
    // Older months are reconciled, as a real ledger would be.
    const cutoff = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    for (const t of out) t.reconciled = t.date < cutoff;
    computeBalances(out);
    return { txns: out, today };
}

/** Splits a transaction into 2 or 3 parts that add up to it. */
function splitInto(txn: Txn, random: () => number) {
    const parts = 2 + Math.floor(random() * 2);
    const splits: Txn[] = [];
    let left = txn.amount;
    for (let i = 0; i < parts; i++) {
        const amount =
            i === parts - 1 ? round2(left) : round2(txn.amount * (0.25 + random() * 0.3));
        left -= amount;
        splits.push(
            splitPart(
                txn,
                i + 1,
                i === 0 ? "Groceries" : SPLIT_PARTS[1 + Math.floor(random() * 3)],
                amount,
            ),
        );
    }
    txn.splits = splits;
}

export const splitPart = (parent: Txn, n: number, category: Category, amount: number): Txn => ({
    ...parent,
    id: \`\${parent.id}.\${n}\`,
    parentId: parent.id,
    category,
    amount,
    base: round2(amount * RATES[parent.currency]),
    balance: undefined,
    splits: undefined,
    memo: "",
});

/** Each account's balance after each of its transactions, in date order; ties keep their order. */
export function computeBalances(txns: Txn[]): void {
    const order = txns.slice().sort((a, b) => a.date.getTime() - b.date.getTime());
    const running = new Map(ACCOUNTS.map((a) => [a.id, a.opening]));
    for (const t of order) {
        const balance = round2((running.get(t.account) ?? 0) + t.amount);
        running.set(t.account, balance);
        t.balance = balance;
    }
}

/** Sum of a split's parts minus its total; 0 when it adds up or has no parts. */
export const splitGap = (t: Txn): number => {
    if (!t.splits?.length) return 0;
    let sum = 0;
    for (const s of t.splits) sum += s.amount;
    return round2(sum - t.amount);
};

/** Money out per category in one month, in CZK, split parts by their own category. */
export function spendByCategory(txns: readonly Txn[], month: string): Map<Category, number> {
    const out = new Map<Category, number>();
    const add = (c: Category, base: number) => out.set(c, (out.get(c) ?? 0) - base);
    for (const t of txns) {
        if (t.month !== month) continue;
        if (t.splits?.length) for (const s of t.splits) add(s.category, s.base);
        else add(t.category, t.base);
    }
    return out;
}

// ---- CSV statements ----

export type ImportField = "date" | "payee" | "amount" | "memo" | "skip";

/** Splits CSV text into rows; quotes, \`;\` or \`,\` delimiters and CRLF are handled. */
export function parseCsv(text: string): string[][] {
    const firstLine = text.slice(0, text.indexOf("\\n") >>> 0);
    const delimiter =
        (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"' && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (c === '"') quoted = false;
            else field += c;
        } else if (c === '"') quoted = true;
        else if (c === delimiter) {
            row.push(field.trim());
            field = "";
        } else if (c === "\\n" || c === "\\r") {
            if (c === "\\r" && text[i + 1] === "\\n") i++;
            row.push(field.trim());
            field = "";
            if (row.some((f) => f !== "")) rows.push(row);
            row = [];
        } else field += c;
    }
    row.push(field.trim());
    if (row.some((f) => f !== "")) rows.push(row);
    return rows;
}

/** \`2025-03-14\`, \`14.3.2025\`, \`14. 3. 2025\` or \`3/14/2025\`; null when none fits. */
export function parseStatementDate(text: string): Date | null {
    let m = /^(\\d{4})-(\\d{1,2})-(\\d{1,2})/.exec(text);
    if (m) return valid(+m[1], +m[2], +m[3]);
    m = /^(\\d{1,2})\\.\\s*(\\d{1,2})\\.\\s*(\\d{4})/.exec(text);
    if (m) return valid(+m[3], +m[2], +m[1]);
    m = /^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})/.exec(text);
    if (m) return valid(+m[3], +m[1], +m[2]);
    return null;
}
const valid = (y: number, mo: number, d: number) => {
    const date = new Date(y, mo - 1, d, 9);
    return date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
};

/** \`-1 234,50\`, \`-1,234.50\`, \`1234.5 Kč\` and \`(45.00)\`; null when it is not a number. */
export function parseStatementAmount(text: string): number | null {
    let t = text.replace(/[^\\d,.\\-()]/g, "");
    const negative = t.startsWith("(") && t.endsWith(")");
    t = t.replace(/[()]/g, "");
    const comma = t.lastIndexOf(",");
    const dot = t.lastIndexOf(".");
    // The later separator is the decimal one; a lone comma with 1 or 2 digits after it too.
    if (comma > dot) t = t.replace(/\\./g, "").replace(",", ".");
    else t = t.replace(/,/g, "");
    if (!/^-?\\d+(\\.\\d+)?$/.test(t)) return null;
    const n = Number(t);
    return negative ? -n : n;
}

/** Guesses each column's field from its header and first value. */
export function guessMapping(header: readonly string[], first: readonly string[]): ImportField[] {
    const taken = new Set<ImportField>();
    return header.map((h, i) => {
        const name = h.toLowerCase();
        const value = first[i] ?? "";
        const pick = (f: ImportField) => {
            if (taken.has(f)) return "skip" as const;
            taken.add(f);
            return f;
        };
        if (/date|datum/.test(name) || parseStatementDate(value)) return pick("date");
        if (/amount|částka|castka|sum/.test(name)) return pick("amount");
        if (/payee|merchant|protistrana|description|popis|name/.test(name)) return pick("payee");
        if (/memo|note|zpráva|zprava/.test(name)) return pick("memo");
        return "skip";
    });
}

export interface ImportResult {
    rows: { date: Date; payee: string; amount: number; memo: string }[];
    /** 1-based line numbers of rows that could not be read. */
    skipped: number[];
}

/** Reads statement rows (after the header) through a column mapping. */
export function readStatement(
    rows: readonly string[][],
    mapping: readonly ImportField[],
): ImportResult {
    const col = (f: ImportField) => mapping.indexOf(f);
    const [dateAt, payeeAt, amountAt, memoAt] = [
        col("date"),
        col("payee"),
        col("amount"),
        col("memo"),
    ];
    const out: ImportResult = { rows: [], skipped: [] };
    for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const date = dateAt >= 0 ? parseStatementDate(r[dateAt] ?? "") : null;
        const amount = amountAt >= 0 ? parseStatementAmount(r[amountAt] ?? "") : null;
        if (!date || amount === null) {
            out.skipped.push(i + 1);
            continue;
        }
        out.rows.push({
            date,
            amount,
            payee: payeeAt >= 0 ? (r[payeeAt] ?? "").toUpperCase() : "",
            memo: memoAt >= 0 ? (r[memoAt] ?? "") : "",
        });
    }
    return out;
}

/** A Czech bank's export: semicolons, decimal commas, day-first dates. */
export const SAMPLE_STATEMENT = \`Datum;Protistrana;Částka;Zpráva
2.1.2026;CORNER COFFEE;-89,00;
2.1.2026;CITY MARKET;-1 245,60;weekly shop
3.1.2026;CITY TRANSIT;-32,00;
4.1.2026;NEW GYM CLUB;-990,00;membership
5.1.2026;STREAM PLUS;-259,00;
6.1.2026;BOOK CORNER;-412,00;gift
7.1.2026;REFUND TECH SHOP;1 299,00;returned cable
8.1.2026;NOODLE BISTRO;-318,00;
bad line;;;\`;
`;export{e as default};