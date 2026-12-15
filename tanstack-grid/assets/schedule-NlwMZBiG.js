var e=`import { pick, seededRandom } from "../../data/d3-random";

export type TaskKind = "project" | "phase" | "task" | "milestone";

export interface Task {
    id: string;
    name: string;
    kind: TaskKind;
    owner: string;
    /** Days from January 1 of the schedule's year. */
    start: number;
    /** 0 for a milestone. Projects and phases span their children. */
    days: number;
    progress: number;
    /** Tasks that must finish before this one starts. */
    deps: readonly string[];
    children?: Task[];
}

export type Zoom = "day" | "week" | "month";

/** One timeline column: the days it covers and its labels. */
export interface Bucket {
    id: string;
    label: string;
    group: string;
    /** First day, from January 1; a week may start in December. */
    startDay: number;
    days: number;
}

export const PX_PER_DAY: Record<Zoom, number> = { day: 28, week: 8, month: 4 };

const PROJECTS = ["Mobile app", "Data platform", "Office move", "Website relaunch"];
const PHASES = ["Discovery", "Design", "Build", "Test", "Launch", "Review"];
const TASKS = [
    "Interviews",
    "Scope",
    "Wireframes",
    "Prototype",
    "Estimates",
    "API",
    "Database",
    "Screens",
    "Payments",
    "Search",
    "Reports",
    "Migration",
    "Load tests",
    "Security review",
    "Docs",
    "Training",
    "Rollout",
    "Feedback",
    "Fixes",
    "Handover",
];
const OWNERS = ["Ana", "Ben", "Chloe", "David", "Eva", "Filip", "Greta", "Hugo"];

/** Days on the timeline: 52 weeks. */
export const SPAN_DAYS = 364;

/** The Monday 26 weeks before \`today\`: the timeline's day 0. */
export const timelineOrigin = (today: Date): Date => {
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 26 * 7);
    return monday;
};

export const dayOf = (origin: Date, date: Date): number =>
    Math.round(
        (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
            origin.getTime()) /
            86_400_000,
    );

export const dateOf = (origin: Date, day: number): Date =>
    new Date(origin.getFullYear(), origin.getMonth(), origin.getDate() + day);

const end = (t: Task) => t.start + t.days;

/** Spans a summary task over its children. */
const summarize = (t: Task): Task => {
    if (!t.children?.length) return t;
    let start = Infinity;
    let finish = -Infinity;
    let done = 0;
    let total = 0;
    for (const c of t.children) {
        start = Math.min(start, c.start);
        finish = Math.max(finish, end(c));
        done += c.progress * Math.max(c.days, 1);
        total += Math.max(c.days, 1);
    }
    return { ...t, start, days: finish - start, progress: total ? done / total : 0 };
};

/** A seeded schedule around \`today\`: projects, phases and tasks with finish-to-start links. */
export const makeSchedule = (today: number): Task[] => {
    const random = seededRandom(2027);
    const yearDays = SPAN_DAYS;
    let n = 0;
    return PROJECTS.map((project, p) => {
        let cursor = today - 90 + p * 30 + Math.floor(random() * 20);
        let lastOfPhase: string | null = null;
        const phases = PHASES.map((phase, f) => {
            const count = 4 + Math.floor(random() * 5);
            let prev: string | null = lastOfPhase;
            const tasks: Task[] = [];
            for (let i = 0; i < count; i++) {
                const linked = prev !== null && random() < 0.65;
                const days = 2 + Math.floor(random() * 9);
                const start = linked ? cursor : Math.max(10, cursor - Math.floor(random() * 6));
                const id = \`t\${++n}\`;
                const startDay = Math.min(start, yearDays - days - 1);
                tasks.push({
                    id,
                    name: pick(random, TASKS),
                    kind: "task",
                    owner: pick(random, OWNERS),
                    start: startDay,
                    days,
                    progress:
                        startDay + days <= today
                            ? 1
                            : startDay >= today
                              ? 0
                              : (today - startDay) / days,
                    deps: linked && prev ? [prev] : [],
                });
                cursor = Math.max(cursor, startDay + days);
                prev = id;
            }
            const gate = \`t\${++n}\`;
            tasks.push({
                id: gate,
                name: \`\${phase} done\`,
                kind: "milestone",
                owner: tasks[0].owner,
                start: Math.min(cursor, yearDays - 1),
                days: 0,
                progress: cursor <= today ? 1 : 0,
                deps: [prev!],
            });
            lastOfPhase = gate;
            cursor += 1 + Math.floor(random() * 4);
            return summarize({
                id: \`p\${p}-\${f}\`,
                name: phase,
                kind: "phase",
                owner: tasks[0].owner,
                start: 0,
                days: 0,
                progress: 0,
                deps: [],
                children: tasks,
            });
        });
        return summarize({
            id: \`p\${p}\`,
            name: project,
            kind: "project",
            owner: OWNERS[p],
            start: 0,
            days: 0,
            progress: 0,
            deps: [],
            children: phases,
        });
    });
};

/** Replaces task \`id\` and re-spans its parents; untouched subtrees keep their objects. */
export const updateTask = (tasks: Task[], id: string, patch: Partial<Task>): Task[] => {
    let changed = false;
    const next = tasks.map((t) => {
        if (t.id === id) {
            changed = true;
            return { ...t, ...patch };
        }
        if (!t.children) return t;
        const children = updateTask(t.children, id, patch);
        if (children === t.children) return t;
        changed = true;
        return summarize({ ...t, children });
    });
    return changed ? next : tasks;
};

/** Every task by id, summary rows included. */
export const indexTasks = (tasks: readonly Task[], out = new Map<string, Task>()) => {
    for (const t of tasks) {
        out.set(t.id, t);
        if (t.children) indexTasks(t.children, out);
    }
    return out;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The timeline's columns at a zoom. */
export const bucketsFor = (origin: Date, zoom: Zoom): Bucket[] => {
    const monthOf = (date: Date) => \`\${MONTHS[date.getMonth()]} \${date.getFullYear()}\`;
    if (zoom === "day")
        return Array.from({ length: SPAN_DAYS }, (_, d) => {
            const date = dateOf(origin, d);
            return {
                id: \`d\${d}\`,
                label: String(date.getDate()),
                group: monthOf(date),
                startDay: d,
                days: 1,
            };
        });
    if (zoom === "week")
        // The origin is a Monday, so weeks line up with it; a week belongs to its Thursday's month.
        return Array.from({ length: SPAN_DAYS / 7 }, (_, w) => ({
            id: \`w\${w}\`,
            label: String(dateOf(origin, w * 7).getDate()),
            group: monthOf(dateOf(origin, w * 7 + 3)),
            startDay: w * 7,
            days: 7,
        }));
    const out: Bucket[] = [];
    const month = new Date(origin.getFullYear(), origin.getMonth(), 1);
    while (dayOf(origin, month) < SPAN_DAYS) {
        const startDay = dayOf(origin, month);
        const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
        out.push({
            id: \`m\${out.length}\`,
            label: MONTHS[month.getMonth()],
            group: String(month.getFullYear()),
            startDay,
            days: dayOf(origin, next) - startDay,
        });
        month.setMonth(month.getMonth() + 1);
    }
    return out;
};

/** Index of the bucket holding \`day\`, clamped to the timeline. */
export const bucketIndex = (buckets: readonly Bucket[], day: number): number => {
    let lo = 0;
    let hi = buckets.length - 1;
    if (day < buckets[0].startDay) return 0;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (buckets[mid].startDay <= day) lo = mid;
        else hi = mid - 1;
    }
    return lo;
};

export const taskEnd = end;
`;export{e as default};