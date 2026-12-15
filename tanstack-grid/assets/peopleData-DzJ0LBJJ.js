var e=`import { pick, seededRandom } from "../../data/d3-random";

export type Presence = "online" | "away" | "busy" | "offline";
export type Level = "CEO" | "VP" | "Director" | "Manager" | "Lead" | "Senior" | "Mid" | "Junior";

export const DEPARTMENTS = [
    "Engineering",
    "Product",
    "Sales",
    "Marketing",
    "Finance",
    "Operations",
] as const;
export type Department = (typeof DEPARTMENTS)[number] | "Executive";

export const LOCATIONS = ["Prague", "Brno", "Berlin", "Lisbon", "London", "Remote"] as const;
export type Location = (typeof LOCATIONS)[number];

/** A person as stored: the tree comes from \`managerId\`. */
export interface Employee {
    id: string;
    name: string;
    email: string;
    phone: string;
    title: string;
    level: Level;
    department: Department;
    team: string;
    location: Location;
    startDate: Date;
    salary: number;
    presence: Presence;
    managerId: string | null;
}

/** A row of the org chart: the person, their reports and their whole org's totals. */
export interface OrgRow extends Employee {
    managerName: string;
    /** People in this person's org, them included. */
    headcount: number;
    /** Salaries of this person's org, them included. */
    orgPay: number;
    reports?: OrgRow[];
}

const FIRST = [
    "Ana",
    "Ben",
    "Chloe",
    "David",
    "Eva",
    "Filip",
    "Greta",
    "Hugo",
    "Iris",
    "Jonas",
    "Klara",
    "Lukas",
    "Mia",
    "Noah",
    "Olga",
    "Petr",
    "Rosa",
    "Simon",
    "Tereza",
    "Viktor",
    "Yara",
    "Zoe",
    "Adam",
    "Bara",
    "Carl",
    "Dana",
    "Emil",
    "Frida",
    "Jan",
    "Lea",
];
const LAST = [
    "Novak",
    "Berg",
    "Silva",
    "Kowal",
    "Meyer",
    "Ricci",
    "Dvorak",
    "Lind",
    "Costa",
    "Weber",
    "Horak",
    "Santos",
    "Fischer",
    "Marek",
    "Nilsson",
    "Pereira",
    "Svoboda",
    "Wagner",
    "Holm",
    "Kral",
    "Moreau",
    "Becker",
    "Cerny",
    "Lopes",
];
const TEAMS: Record<(typeof DEPARTMENTS)[number], readonly string[]> = {
    Engineering: ["Platform", "Mobile", "Web", "Data", "Infra", "Security", "Payments"],
    Product: ["Discovery", "Design", "Research", "Growth"],
    Sales: ["Enterprise", "Mid-market", "Partners", "Renewals"],
    Marketing: ["Brand", "Content", "Events", "Demand"],
    Finance: ["Accounting", "Planning", "Payroll"],
    Operations: ["Facilities", "IT", "Legal", "Recruiting"],
};
const IC_TITLES: Record<(typeof DEPARTMENTS)[number], string> = {
    Engineering: "Engineer",
    Product: "Designer",
    Sales: "Account executive",
    Marketing: "Marketer",
    Finance: "Analyst",
    Operations: "Specialist",
};
const PAY: Record<Level, [number, number]> = {
    CEO: [240_000, 260_000],
    VP: [170_000, 210_000],
    Director: [130_000, 160_000],
    Manager: [95_000, 125_000],
    Lead: [80_000, 100_000],
    Senior: [65_000, 85_000],
    Mid: [48_000, 66_000],
    Junior: [34_000, 47_000],
};
const PRESENCE: readonly Presence[] = [
    "online",
    "online",
    "online",
    "away",
    "busy",
    "offline",
    "offline",
];

export const TOTAL = 5_000;

/** 5,000 people under one CEO: VPs, directors, managers, leads and their teams. */
export function makeEmployees(): Employee[] {
    const random = seededRandom(5000);
    const out: Employee[] = [];
    const used = new Set<string>();
    const person = (
        level: Level,
        title: string,
        department: Department,
        team: string,
        managerId: string | null,
    ): Employee => {
        let name = \`\${pick(random, FIRST)} \${pick(random, LAST)}\`;
        for (let n = 2; used.has(name); n++) name = \`\${name.split(" ").slice(0, 2).join(" ")} \${n}\`;
        used.add(name);
        const [lo, hi] = PAY[level];
        const years = level === "Junior" ? random() * 3 : random() * 12;
        const start = new Date(2026, 0, 1 - Math.round(years * 365));
        const e: Employee = {
            id: \`e\${out.length + 1}\`,
            name,
            email: \`\${name.toLowerCase().replace(/\\s+/g, ".")}@example.com\`,
            phone: \`+420 \${600 + Math.floor(random() * 99)} \${String(Math.floor(random() * 1e6))
                .padStart(6, "0")
                .replace(/(\\d{3})(\\d{3})/, "$1 $2")}\`,
            title,
            level,
            department,
            team,
            location: level === "CEO" ? "Prague" : pick(random, LOCATIONS),
            startDate: start,
            salary: Math.round((lo + random() * (hi - lo)) / 500) * 500,
            presence: pick(random, PRESENCE),
            managerId,
        };
        out.push(e);
        return e;
    };
    const ceo = person("CEO", "Chief executive", "Executive", "Leadership", null);
    // 6 VPs, 4 directors each, 4 managers each, 5 leads each: the rest are spread over the leads.
    const leads = DEPARTMENTS.length * 4 * 4 * 5;
    const ics = TOTAL - 1 - DEPARTMENTS.length * (1 + 4 + 16 + 80);
    const perLead = Math.floor(ics / leads);
    let extra = ics - perLead * leads;
    const icLevels: Level[] = ["Senior", "Mid", "Mid", "Junior"];
    for (const dept of DEPARTMENTS) {
        const vp = person("VP", \`VP \${dept}\`, dept, "Leadership", ceo.id);
        const teams = TEAMS[dept];
        let t = 0;
        for (let d = 0; d < 4; d++) {
            const director = person("Director", \`\${dept} director\`, dept, "Leadership", vp.id);
            for (let m = 0; m < 4; m++, t++) {
                const team = \`\${teams[t % teams.length]} \${Math.floor(t / teams.length) + 1}\`;
                const manager = person("Manager", \`\${dept} manager\`, dept, team, director.id);
                for (let l = 0; l < 5; l++) {
                    const lead = person("Lead", "Team lead", dept, team, manager.id);
                    const n = perLead + (extra-- > 0 ? 1 : 0);
                    for (let k = 0; k < n; k++) {
                        const level = pick(random, icLevels);
                        person(
                            level,
                            \`\${level} \${IC_TITLES[dept].toLowerCase()}\`,
                            dept,
                            team,
                            lead.id,
                        );
                    }
                }
            }
        }
    }
    return out;
}

/** Builds the org tree with each person's org totals; unchanged people keep their row object. */
export function buildOrg(
    people: readonly Employee[],
    previous?: Map<string, OrgRow>,
): {
    roots: OrgRow[];
    byId: Map<string, OrgRow>;
} {
    const children = new Map<string | null, Employee[]>();
    const byEmp = new Map<string, Employee>();
    for (const p of people) {
        byEmp.set(p.id, p);
        const list = children.get(p.managerId);
        if (list) list.push(p);
        else children.set(p.managerId, [p]);
    }
    const byId = new Map<string, OrgRow>();
    const build = (p: Employee): OrgRow => {
        const kids = (children.get(p.id) ?? []).map(build);
        let headcount = 1;
        let orgPay = p.salary;
        for (const k of kids) {
            headcount += k.headcount;
            orgPay += k.orgPay;
        }
        const managerName = p.managerId ? (byEmp.get(p.managerId)?.name ?? "") : "";
        const old = previous?.get(p.id);
        const reports = kids.length ? kids : undefined;
        const same =
            old &&
            old.headcount === headcount &&
            old.orgPay === orgPay &&
            old.managerName === managerName &&
            sameEmployee(old, p) &&
            sameList(old.reports, reports);
        const row: OrgRow = same ? old : { ...p, managerName, headcount, orgPay, reports };
        byId.set(p.id, row);
        return row;
    };
    const roots = (children.get(null) ?? []).map(build);
    return { roots, byId };
}

const sameList = (a: OrgRow[] | undefined, b: OrgRow[] | undefined) =>
    a === b || (!!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]));

const sameEmployee = (a: Employee, b: Employee) =>
    (Object.keys(b) as (keyof Employee)[]).every((k) => a[k] === b[k]);

/** True when \`id\` is \`ancestor\` or sits anywhere under them. */
export const isUnder = (byId: Map<string, OrgRow>, id: string, ancestor: string): boolean => {
    for (let at: string | null = id; at; at = byId.get(at)?.managerId ?? null) {
        if (at === ancestor) return true;
    }
    return false;
};
`;export{e as default};