var e=`import type { GridCellNotesModel } from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";

export interface Task {
    id: string;
    title: string;
    status: string;
    assignee: string;
    priority: string;
    /** Story points. */
    points: number;
    due: Date;
}

/** Sprint statuses in board order; the backlog is its own grid. */
export const STATUSES = ["To do", "In progress", "In review", "Done"] as const;
export const BACKLOG = "Backlog";
export const PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export const POINTS = [1, 2, 3, 5, 8, 13] as const;
export const PEOPLE = ["Ada Novak", "Ben Okafor", "Chloe Ramos", "Dev Tanaka", "Elena Weber"];

const VERBS = ["Fix", "Design", "Write", "Review", "Test", "Plan", "Ship", "Measure"];
const THINGS = [
    "sign-up form",
    "invoice export",
    "search results",
    "push notifications",
    "password reset",
    "dashboard charts",
    "release notes",
    "pricing page",
    "rate limits",
    "dark mode",
    "account settings",
    "onboarding tour",
];

// Fixed dates, so every load and test sees the same sprint.
const SPRINT_START = new Date(2027, 0, 4);
const day = (n: number) =>
    new Date(SPRINT_START.getFullYear(), SPRINT_START.getMonth(), SPRINT_START.getDate() + n);

const makeTasks = (seed: number, prefix: string, count: number, status: () => string): Task[] => {
    const random = seededRandom(seed);
    return Array.from({ length: count }, (_, i) => ({
        id: \`\${prefix}-\${101 + i}\`,
        title: \`\${pick(random, VERBS)} \${pick(random, THINGS)}\`,
        status: status(),
        assignee: pick(random, PEOPLE),
        priority: pick(random, PRIORITIES),
        points: pick(random, POINTS),
        due: day(Math.floor(random() * 14)),
    }));
};

const rank = (status: string) => STATUSES.indexOf(status as (typeof STATUSES)[number]);

/** The sprint's tasks, in board order so the status groups show as columns of a board would. */
export const makeSprint = (): Task[] => {
    const random = seededRandom(5);
    const tasks = makeTasks(21, "SPR", 28, () => pick(random, STATUSES));
    return tasks.sort((a, b) => rank(a.status) - rank(b.status));
};

export const makeBacklog = (): Task[] => makeTasks(34, "BKL", 24, () => BACKLOG);

const at = (y: number, m: number, d: number, h: number) => new Date(y, m, d, h).getTime();

/** Review threads on a few sprint cells; one of them is resolved. */
export const SPRINT_NOTES: GridCellNotesModel = {
    "SPR-101": {
        title: {
            comments: [
                {
                    id: "c1",
                    text: "Can we split this into two tasks?",
                    author: "Chloe Ramos",
                    time: at(2027, 0, 4, 10),
                },
                {
                    id: "c2",
                    text: "Yes, the second half moves to next sprint.",
                    author: "Ada Novak",
                    time: at(2027, 0, 4, 14),
                },
            ],
        },
    },
    "SPR-104": {
        due: {
            comments: [
                {
                    id: "c3",
                    text: "Due date moved after the design review.",
                    author: "Ben Okafor",
                    time: at(2027, 0, 5, 9),
                },
            ],
            resolved: true,
        },
    },
    "SPR-106": {
        points: {
            comments: [
                {
                    id: "c4",
                    text: "Feels bigger than 3 points.",
                    author: "Dev Tanaka",
                    time: at(2027, 0, 6, 11),
                },
                {
                    id: "c5",
                    text: "Agreed, it touches billing too.",
                    author: "Elena Weber",
                    time: at(2027, 0, 6, 15),
                },
            ],
        },
    },
};

/** Notes in a model, counting every comment of every thread. */
export const countComments = (model: GridCellNotesModel): number => {
    let n = 0;
    for (const cells of Object.values(model))
        for (const note of Object.values(cells)) n += note.comments.length;
    return n;
};
`;export{e as default};