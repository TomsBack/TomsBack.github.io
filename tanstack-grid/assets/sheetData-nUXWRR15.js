var e=`import { pick, seededRandom } from "../../data/d3-random";

export const MONTHS = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
] as const;
export type Month = (typeof MONTHS)[number];

export const MONTH_TITLES: Record<Month, string> = {
    jan: "Jan",
    feb: "Feb",
    mar: "Mar",
    apr: "Apr",
    may: "May",
    jun: "Jun",
    jul: "Jul",
    aug: "Aug",
    sep: "Sep",
    oct: "Oct",
    nov: "Nov",
    dec: "Dec",
};

export interface BudgetLine extends Record<Month, number> {
    id: string;
    line: number;
    team: string;
    item: string;
    owner: string;
}

export const TEAMS = ["Design", "Field", "Finance", "Marketing", "Platform", "Sales", "Support"];
export const OWNERS = ["Ava", "Ben", "Chloe", "Dev", "Eli", "Fay", "Gus", "Hana"];
const ITEMS = [
    "Cloud hosting",
    "Conference",
    "Contractors",
    "Hardware",
    "Licenses",
    "Office rent",
    "Printing",
    "Recruiting",
    "Software",
    "Training",
    "Travel",
    "Workshops",
];

export const LINE_COUNT = 2000;

/** Seeded budget lines; one object literal per row. */
export const makeLines = (count = LINE_COUNT): BudgetLine[] => {
    const random = seededRandom(4242);
    const amount = () => Math.round(random() * 40) * 50;
    const lines = new Array<BudgetLine>(count);
    for (let i = 0; i < count; i++) {
        lines[i] = {
            id: \`L\${i + 1}\`,
            line: i + 1,
            team: pick(random, TEAMS),
            item: pick(random, ITEMS),
            owner: pick(random, OWNERS),
            jan: amount(),
            feb: amount(),
            mar: amount(),
            apr: amount(),
            may: amount(),
            jun: amount(),
            jul: amount(),
            aug: amount(),
            sep: amount(),
            oct: amount(),
            nov: amount(),
            dec: amount(),
        };
    }
    return lines;
};

export const lineTotal = (l: BudgetLine): number =>
    l.jan + l.feb + l.mar + l.apr + l.may + l.jun + l.jul + l.aug + l.sep + l.oct + l.nov + l.dec;
`;export{e as default};