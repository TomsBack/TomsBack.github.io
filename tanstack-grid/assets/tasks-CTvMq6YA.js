var e=`import { pick, seededRandom } from "../../data/d3-random";

export interface Task {
    id: number;
    title: string;
    project: string;
    status: string;
    assignee: string;
    priority: string;
    /** 0 to 100. */
    progress: number;
    due: Date;
    /** Hours. */
    estimate: number;
    notes: string;
}

export const STATUSES = ["Backlog", "To do", "In progress", "In review", "Done"] as const;
export const PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export const ASSIGNEES = [
    "Ada Novak",
    "Ben Okafor",
    "Chloe Ramos",
    "Dev Tanaka",
    "Elena Weber",
    "Farid Haddad",
    "Grace Moreau",
    "Hiro Silva",
] as const;
export const ME = ASSIGNEES[0];

const PROJECTS = ["Website", "Mobile app", "Billing", "Onboarding", "Search", "Reports"];
const VERBS = ["Fix", "Design", "Write", "Review", "Test", "Plan", "Ship", "Clean up", "Measure"];
const THINGS = [
    "sign-up form",
    "invoice export",
    "search results page",
    "push notifications",
    "password reset email",
    "dashboard charts",
    "release notes",
    "pricing page",
    "API rate limits",
    "dark mode colors",
    "account settings",
    "onboarding checklist",
];
const NOTES = [
    "Waiting on the design review before the next step.",
    "Customer asked for this in last week's call.",
    "Split into two smaller tasks if it runs long.",
    "Needs a check on mobile and desktop.",
    "Blocked until the billing change ships.",
    "Pair with support to test the common cases.",
];

/** Today at local midnight: due dates and the overdue check share it. */
export const today = (): Date => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

const progressFor = (status: string, random: () => number): number => {
    if (status === "Done") return 100;
    if (status === "Backlog" || status === "To do") return 0;
    const base = status === "In review" ? 80 : 20;
    return Math.min(95, base + Math.round(random() * 12) * 5);
};

export function makeTask(id: number, random: () => number, start = today()): Task {
    const status = pick(random, STATUSES);
    return {
        id,
        title: \`\${pick(random, VERBS)} \${pick(random, THINGS)}\`,
        project: pick(random, PROJECTS),
        status,
        assignee: pick(random, ASSIGNEES),
        priority: pick(random, PRIORITIES),
        progress: progressFor(status, random),
        due: new Date(
            start.getFullYear(),
            start.getMonth(),
            start.getDate() + Math.round(random() * 60 - 20),
        ),
        estimate: 1 + Math.round(random() * 15),
        notes: pick(random, NOTES),
    };
}

/** The same tasks on every load; due dates spread from 20 days ago to 40 days ahead. */
export function makeTasks(count: number, seed = 2026): Task[] {
    const random = seededRandom(seed);
    const start = today();
    const out: Task[] = Array.from({ length: count });
    for (let i = 0; i < count; i++) out[i] = makeTask(i + 1, random, start);
    return out;
}

export const isOverdue = (task: Task, now: Date): boolean =>
    task.status !== "Done" && task.due < now;
`;export{e as default};