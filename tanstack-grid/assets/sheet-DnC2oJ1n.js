var e=`import { pick, seededRandom } from "../../data/d3-random";

/** A person's week (a parent row) or one project's hours in it (a child row). */
export interface SheetRow {
    /** \`p3\` for a person, \`p3:apollo\` for a project line. */
    id: string;
    name: string;
    /** Hours per day, Monday first; null for none. Person rows add up their projects. */
    hours: readonly (number | null)[];
    projects?: readonly SheetRow[];
    /** Days off, Monday first. */
    leave?: readonly boolean[];
}

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEK_LIMIT = 40;

const FIRST = ["Alex", "Bea", "Chris", "Dana", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jana"];
const LAST = ["Novak", "Reed", "Marsh", "Holt", "Lind", "Kral", "Stone", "Vance", "Moss", "Pike"];
const PROJECTS = [
    "Apollo portal",
    "Billing rework",
    "Data warehouse",
    "Field app",
    "Support",
    "Training",
] as const;

const slug = (s: string) => s.toLowerCase().replace(/\\s+/g, "-");

const dayHours = (random: () => number): number | null => {
    const r = random();
    return r < 0.35 ? null : Math.round((1 + random() * 5) * 4) / 4;
};

/**
 * One week's sheet. \`week\` 0 is this week, -1 the one before; past weeks are filled in, this
 * week only up to Wednesday, later weeks are empty.
 */
export const makeWeek = (people: number, week: number): SheetRow[] => {
    const shape = seededRandom(11);
    const values = seededRandom(1000 + week);
    const rows: SheetRow[] = [];
    for (let p = 0; p < people; p++) {
        const name = \`\${FIRST[p % FIRST.length]} \${LAST[Math.floor(p / FIRST.length) % LAST.length]}\`;
        const count = 2 + Math.floor(shape() * 3);
        const names = new Set<string>();
        while (names.size < count) names.add(pick(shape, PROJECTS));
        // Every third person takes Thursday and Friday off this week.
        const leave = DAYS.map((_, d) => week === 0 && p % 3 === 1 && (d === 3 || d === 4));
        const filledDays = week < 0 ? 5 : week === 0 ? 3 : 0;
        const projects = [...names].map((project) => ({
            id: \`p\${p}:\${slug(project)}\`,
            name: project,
            hours: DAYS.map((_, d) => (d < filledDays && !leave[d] ? dayHours(values) : null)),
            leave,
        }));
        rows.push(withTotals({ id: \`p\${p}\`, name, hours: [], projects, leave }));
    }
    return rows;
};

/** The person row's hours: its projects' hours added per day. */
export const withTotals = (person: SheetRow): SheetRow => ({
    ...person,
    hours: DAYS.map((_, d) => {
        let sum: number | null = null;
        for (const p of person.projects ?? []) {
            const h = p.hours[d];
            if (h != null) sum = (sum ?? 0) + h;
        }
        return sum;
    }),
});

export const weekTotal = (row: SheetRow): number =>
    row.hours.reduce<number>((sum, h) => sum + (h ?? 0), 0);

/** \`rows\` with one project line replaced; its person's totals follow. */
export const replaceLine = (rows: readonly SheetRow[], line: SheetRow): SheetRow[] => {
    const personId = line.id.split(":")[0];
    return rows.map((person) =>
        person.id === personId
            ? withTotals({
                  ...person,
                  projects: person.projects?.map((p) => (p.id === line.id ? line : p)),
              })
            : person,
    );
};

/** Monday of the week \`week\` weeks from the one holding \`today\`. */
export const mondayOf = (today: Date, week: number): Date => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + week * 7);
    return d;
};
`;export{e as default};