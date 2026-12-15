var e=`import {
    DataSourceError,
    serverListMatch,
    type ServerFilter,
    type ServerQuery,
} from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";

export const ROLES = ["Owner", "Admin", "Editor", "Viewer"] as const;
export const TEAMS = ["Sales", "Support", "Engineering", "Finance", "Marketing"] as const;
export const STATUSES = ["Active", "Invited", "Suspended"] as const;
export type Role = (typeof ROLES)[number];
export type Team = (typeof TEAMS)[number];
export type Status = (typeof STATUSES)[number];

export interface User {
    id: string;
    name: string;
    email: string;
    role: Role;
    team: Team;
    status: Status;
    lastLogin: Date | null;
    created: Date;
}

/** The fields a create or an edit sends. */
export type UserInput = Pick<User, "name" | "email" | "role" | "team" | "status">;

const FIRST = [
    "Ava",
    "Ben",
    "Chloe",
    "Dan",
    "Ella",
    "Finn",
    "Gia",
    "Hugo",
    "Iris",
    "Jon",
    "Kai",
    "Lena",
    "Milo",
    "Nora",
    "Omar",
    "Pia",
    "Quinn",
    "Rosa",
    "Sam",
    "Tara",
    "Uma",
    "Vic",
    "Wes",
    "Yara",
];
const LAST = [
    "Adams",
    "Baker",
    "Cruz",
    "Diaz",
    "Evans",
    "Fox",
    "Gray",
    "Hale",
    "Ito",
    "James",
    "Khan",
    "Lund",
    "Moss",
    "Novak",
    "Ortiz",
    "Park",
    "Quist",
    "Reed",
    "Silva",
    "Tran",
    "Underwood",
    "Vega",
    "Ward",
    "Young",
];

export const USER_COUNT = 10_000;
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1);

const generate = (count: number): User[] => {
    const random = seededRandom(23);
    const users: User[] = new Array(count);
    for (let i = 0; i < count; i++) {
        const first = pick(random, FIRST);
        const last = pick(random, LAST);
        const r = random();
        const role: Role = i < 3 ? "Owner" : r < 0.06 ? "Admin" : r < 0.4 ? "Editor" : "Viewer";
        const s = random();
        const status: Status = s < 0.82 ? "Active" : s < 0.94 ? "Invited" : "Suspended";
        const created = NOW - Math.floor(random() * 1500) * DAY;
        users[i] = {
            id: \`u\${String(i + 1).padStart(5, "0")}\`,
            name: \`\${first} \${last}\`,
            email: \`\${first}.\${last}\${i + 1}@example.com\`.toLowerCase(),
            role,
            team: pick(random, TEAMS),
            status,
            lastLogin:
                status === "Invited"
                    ? null
                    : new Date(NOW - Math.floor(random() * 120 * 24) * (DAY / 24)),
            created: new Date(created),
        };
    }
    return users;
};

export type FailureMode = "off" | "next" | "rate";

export interface ServerLogEntry {
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string;
    status: number;
}

const SEARCHED = ["name", "email", "team", "role", "status"] as const;

/**
 * A pretend REST backend for users: it reads only the wire format (\`ServerQuery\`) with its own
 * evaluator, and answers after \`latencyMs\`, failing when told to.
 */
export class UsersServer {
    latencyMs = 250;
    failure: FailureMode = "off";
    requests = 0;
    readonly log: ServerLogEntry[] = [];
    private users = generate(USER_COUNT);
    private nextId = USER_COUNT + 1;
    private listeners = new Set<() => void>();
    private readonly random = seededRandom(5);
    private snapshot = { latencyMs: this.latencyMs, failure: this.failure, requests: 0 };

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    };
    getSnapshot = () => this.snapshot;

    private changed() {
        this.snapshot = {
            latencyMs: this.latencyMs,
            failure: this.failure,
            requests: this.requests,
        };
        for (const l of this.listeners) l();
    }

    setLatency(ms: number) {
        this.latencyMs = ms;
        this.changed();
    }

    setFailure(mode: FailureMode) {
        this.failure = mode;
        this.changed();
    }

    /** GET /users?offset&limit&query: one sorted, filtered slice and the total. */
    async list(start: number, end: number, query: ServerQuery, signal?: AbortSignal) {
        await this.call("GET", \`/users?offset=\${start}&limit=\${end - start}\`, signal);
        let rows = query.filter ? this.users.filter(compile(query.filter)) : this.users;
        const needle = query.quickFilter?.trim().toLowerCase();
        if (needle)
            rows = rows.filter((u) => SEARCHED.some((f) => u[f].toLowerCase().includes(needle)));
        if (query.sort.length) rows = sortUsers(rows, query.sort);
        return { rows: rows.slice(start, end), rowCount: rows.length };
    }

    /** GET /users/facets/:field */
    async facets(field: string, search: string | undefined, signal?: AbortSignal) {
        await this.call("GET", \`/users/facets/\${field}\`, signal);
        const needle = search?.toLowerCase() ?? "";
        const values = new Set<string>();
        for (const u of this.users) {
            const v = text(u[field as keyof User]);
            if (!needle || v.toLowerCase().includes(needle)) values.add(v);
        }
        const sorted = [...values].sort();
        return { values: sorted.slice(0, 200), truncated: sorted.length > 200 };
    }

    /** POST /users: 409 when the email is taken. */
    async create(input: UserInput, signal?: AbortSignal): Promise<User> {
        await this.call("POST", "/users", signal);
        this.checkEmail(input.email, null);
        const user: User = {
            ...input,
            id: \`u\${String(this.nextId++).padStart(5, "0")}\`,
            lastLogin: null,
            created: new Date(),
        };
        this.users = [user, ...this.users];
        return user;
    }

    /** PATCH /users: \`{ id, values }\` per user. */
    async update(updates: { id: string; values: Partial<UserInput> }[], signal?: AbortSignal) {
        await this.call("PATCH", "/users", signal);
        for (const { id, values } of updates) {
            if (values.email !== undefined) this.checkEmail(values.email, id);
            if (!this.users.some((u) => u.id === id))
                throw new DataSourceError("User not found", { status: 404 });
        }
        const byId = new Map(updates.map((u) => [u.id, u.values]));
        this.users = this.users.map((u) => (byId.has(u.id) ? { ...u, ...byId.get(u.id) } : u));
    }

    /** DELETE /users?ids: the removed users, for an undo. */
    async remove(ids: readonly string[], signal?: AbortSignal): Promise<User[]> {
        await this.call("DELETE", \`/users?ids=\${ids.join(",")}\`, signal);
        const gone = new Set(ids);
        const removed = this.users.filter((u) => gone.has(u.id));
        this.users = this.users.filter((u) => !gone.has(u.id));
        return removed;
    }

    /** POST /users/restore: puts deleted users back. */
    async restore(users: readonly User[], signal?: AbortSignal) {
        await this.call("POST", "/users/restore", signal);
        const known = new Set(this.users.map((u) => u.id));
        this.users = [...users.filter((u) => !known.has(u.id)), ...this.users];
    }

    private checkEmail(email: string, id: string | null) {
        const lower = email.trim().toLowerCase();
        if (this.users.some((u) => u.email === lower && u.id !== id))
            throw new DataSourceError(\`Email taken: \${lower}\`, { status: 409 });
    }

    private async call(method: ServerLogEntry["method"], path: string, signal?: AbortSignal) {
        this.requests++;
        const entry: ServerLogEntry = { method, path, status: 0 };
        this.log.push(entry);
        if (this.log.length > 200) this.log.shift();
        this.changed();
        await delay(this.latencyMs, signal);
        const fail = this.failure === "next" || (this.failure === "rate" && this.random() < 0.25);
        if (this.failure === "next") this.setFailure("off");
        entry.status = fail ? 503 : 200;
        if (fail) throw new DataSourceError("HTTP 503", { status: 503 });
    }
}

const delay = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        if (signal?.aborted) return reject(signal.reason);
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", abort);
            resolve();
        }, ms);
        const abort = () => {
            clearTimeout(timer);
            reject(signal!.reason);
        };
        signal?.addEventListener("abort", abort, { once: true });
    });

const text = (v: unknown): string =>
    v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
const time = (v: unknown): number | null => {
    if (v instanceof Date) return v.getTime();
    if (typeof v === "string" || typeof v === "number") {
        const t = typeof v === "number" ? v : Date.parse(v);
        return Number.isNaN(t) ? null : t;
    }
    return null;
};
// Filter lists hold dates at whole seconds.
const key = (v: unknown): string | null =>
    v == null
        ? null
        : v instanceof Date
          ? new Date(Math.floor(v.getTime() / 1000) * 1000).toISOString()
          : String(v);

type Test = (u: User) => boolean;

/** The backend's own reading of a wire-format filter. */
const compile = (filter: ServerFilter): Test => {
    switch (filter.op) {
        case "and":
        case "or": {
            const tests = filter.filters.map(compile);
            return filter.op === "and"
                ? (u) => tests.every((t) => t(u))
                : (u) => tests.some((t) => t(u));
        }
        case "custom":
            return () => true;
    }
    const field = filter.field as keyof User;
    switch (filter.op) {
        case "in":
        case "notIn": {
            const values = new Set(filter.values);
            const keep = filter.op === "in";
            return (u) => values.has(key(u[field])) === keep;
        }
        case "contains":
        case "notContains":
        case "startsWith":
        case "endsWith": {
            const needle = filter.value.toLowerCase();
            const op = filter.op;
            return (u) => {
                const hay = text(u[field]).toLowerCase();
                if (op === "contains") return hay.includes(needle);
                if (op === "notContains") return !hay.includes(needle);
                return op === "startsWith" ? hay.startsWith(needle) : hay.endsWith(needle);
            };
        }
        case "hasAny":
        case "hasAll":
        case "hasNone":
        case "isEmpty":
            return (u) => serverListMatch(filter, u[field]);
        case "between": {
            const from = time(filter.from) ?? 0;
            const to = time(filter.to) ?? 0;
            return (u) => {
                const t = time(u[field]);
                return t !== null && t >= from && t <= to;
            };
        }
    }
    const { op, type, value } = filter;
    const cmp =
        type === "date"
            ? (u: User) => (time(u[field]) ?? Number.NaN) - (time(value) ?? 0)
            : (u: User) => text(u[field]).toLowerCase().localeCompare(text(value).toLowerCase());
    return (u) => {
        const c = cmp(u);
        if (Number.isNaN(c)) return op === "neq";
        if (op === "eq") return c === 0;
        if (op === "neq") return c !== 0;
        if (op === "lt") return c < 0;
        if (op === "lte") return c <= 0;
        if (op === "gt") return c > 0;
        return c >= 0;
    };
};

const collator = new Intl.Collator("en");
// Never-logged-in users (null dates) sort first.
const sortUsers = (rows: readonly User[], sort: ServerQuery["sort"]) =>
    rows.slice().sort((a, b) => {
        for (const { field, direction } of sort) {
            const x = a[field as keyof User];
            const y = b[field as keyof User];
            const c =
                x instanceof Date || y instanceof Date || x === null || y === null
                    ? (time(x) ?? -1) - (time(y) ?? -1)
                    : collator.compare(x, y);
            if (c !== 0) return direction === "desc" ? -c : c;
        }
        return a.id < b.id ? -1 : 1;
    });
`;export{e as default};