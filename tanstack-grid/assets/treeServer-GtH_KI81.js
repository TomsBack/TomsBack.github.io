var e=`import { pick, seededRandom } from "../../data/d3-random";

/** A department, team or person: \`key\` is unique among its siblings, \`childrenCount\` 0 for people. */
export interface OrgNode {
    id: string;
    key: string;
    name: string;
    role: string;
    location: string;
    headcount: number;
    childrenCount: number;
}

interface Node extends OrgNode {
    children: Node[];
}

const DEPARTMENTS = ["Engineering", "Sales", "Marketing", "Finance", "Operations", "Support"];
const REGIONS = ["North", "South", "East", "West", "Central", "Online", "Partner"];
const TEAMS = ["Platform", "Mobile", "Web", "Data", "Field", "Partners", "Brand", "Growth"];
const FIRST = ["Ana", "Ben", "Chloe", "David", "Eva", "Filip", "Greta", "Hugo", "Iris", "Jonas"];
const LAST = ["Novak", "Berg", "Silva", "Kowal", "Meyer", "Ricci", "Dvorak", "Lind"];
const ROLES = ["Engineer", "Analyst", "Designer", "Specialist", "Coordinator"];
const CITIES = ["Prague", "Berlin", "Lisbon", "Oslo", "Vienna"];

const node = (
    id: string,
    name: string,
    role: string,
    location: string,
    children: Node[],
): Node => ({
    id,
    key: id.slice(id.lastIndexOf(".") + 1),
    name,
    role,
    location,
    headcount: children.length ? children.reduce((sum, c) => sum + c.headcount, 0) : 1,
    childrenCount: children.length,
    children,
});

/** 42 departments, 2 to 6 teams each, 3 to 12 people per team. */
const makeOrg = (): Node[] => {
    const random = seededRandom(11);
    const out: Node[] = [];
    for (const region of REGIONS)
        for (const dept of DEPARTMENTS) {
            const d = String(out.length);
            const teams = Array.from({ length: 2 + Math.floor(random() * 5) }, (_, t) => {
                const people = Array.from({ length: 3 + Math.floor(random() * 10) }, (_, p) => {
                    const name = \`\${pick(random, FIRST)} \${pick(random, LAST)}\`;
                    return node(
                        \`\${d}.\${t}.\${p}\`,
                        name,
                        pick(random, ROLES),
                        pick(random, CITIES),
                        [],
                    );
                });
                return node(
                    \`\${d}.\${t}\`,
                    \`\${pick(random, TEAMS)} team \${t + 1}\`,
                    "Team",
                    people[0].location,
                    people,
                );
            });
            out.push(node(d, \`\${dept} \${region}\`, "Department", teams[0].location, teams));
        }
    return out;
};

const ORG = makeOrg();

const plain = ({ children: _children, ...row }: Node): OrgNode => row;

export interface TreeServerStats {
    requests: number;
    childRequests: number;
    aborted: number;
    failed: number;
}

/**
 * A pretend backend for tree data: \`groupKeys=[]\` answers the departments, \`groupKeys=["3"]\`
 * department 3's teams, \`groupKeys=["3","1"]\` that team's people. Search and the name filter
 * keep a row when it or a row below it matches.
 */
export class TreeServer {
    latencyMs = 300;
    failNext = false;
    stats: TreeServerStats = { requests: 0, childRequests: 0, aborted: 0, failed: 0 };
    private listeners = new Set<() => void>();

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    getStats = () => this.stats;

    private update(change: Partial<TreeServerStats>) {
        this.stats = { ...this.stats, ...change };
        for (const l of this.listeners) l();
    }

    setLatency(ms: number) {
        this.latencyMs = ms;
        this.update({});
    }

    setFailNext(fail: boolean) {
        this.failNext = fail;
        this.update({});
    }

    /** \`fetch(url, { signal })\` for \`/api/org?...\`. */
    fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const params = new URL(String(input), "http://fake.local").searchParams;
        const keys = JSON.parse(params.get("groupKeys") ?? "null") as string[] | null;
        this.update({
            requests: this.stats.requests + 1,
            childRequests: this.stats.childRequests + (keys?.length ? 1 : 0),
        });
        const signal = init?.signal ?? undefined;
        try {
            await delay(this.latencyMs, signal);
        } catch (err) {
            this.update({ aborted: this.stats.aborted + 1 });
            throw err;
        }
        if (this.failNext) {
            this.failNext = false;
            this.update({ failed: this.stats.failed + 1 });
            return json({ message: "HTTP 503" }, 503);
        }
        return json(this.query(params, keys));
    };

    private query(params: URLSearchParams, keys: string[] | null) {
        let level: Node[] = ORG;
        if (keys === null) level = flatten(ORG);
        else for (const key of keys) level = level.find((n) => n.key === key)?.children ?? [];
        const search = params.get("q")?.toLowerCase() ?? "";
        const name = nameFilter(params.get("filter"));
        const terms = [search, name].filter(Boolean);
        let rows = terms.length ? level.filter((n) => terms.every((t) => matches(n, t))) : level;
        const sort = params.get("sort")?.split(",")[0]?.split(":");
        if (sort) {
            const field = sort[0] as keyof OrgNode;
            const dir = sort[1] === "desc" ? -1 : 1;
            rows = rows.slice().sort((a, b) => {
                const x = a[field];
                const y = b[field];
                return (
                    (typeof x === "number"
                        ? x - (y as number)
                        : String(x).localeCompare(String(y))) * dir
                );
            });
        }
        const pageSize = Number(params.get("pageSize") ?? params.get("limit") ?? 100);
        const offset = params.has("page")
            ? Number(params.get("page")) * pageSize
            : Number(params.get("offset") ?? 0);
        return { rows: rows.slice(offset, offset + pageSize).map(plain), rowCount: rows.length };
    }
}

const flatten = (nodes: Node[]): Node[] => nodes.flatMap((n) => [n, ...flatten(n.children)]);

/** A row matches when it or any row below it does. */
const matches = (n: Node, term: string): boolean =>
    n.name.toLowerCase().includes(term) || n.children.some((c) => matches(c, term));

/** The text of a \`contains\` rule on the name column; other filters are not served here. */
const nameFilter = (filter: string | null): string => {
    if (!filter) return "";
    const f = JSON.parse(filter) as { op: string; field?: string; value?: unknown };
    return f.op === "contains" && f.field === "name" ? String(f.value).toLowerCase() : "";
};

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const delay = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const abort = () => {
            clearTimeout(timer);
            reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
        };
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", abort);
            resolve();
        }, ms);
        if (signal?.aborted) abort();
        else signal?.addEventListener("abort", abort, { once: true });
    });
`;export{e as default};