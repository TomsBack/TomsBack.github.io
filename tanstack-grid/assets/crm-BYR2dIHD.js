var e=`import {
    dateColumn,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type PersistedState,
} from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";

export interface Contact {
    id: string;
    name: string;
    company: string;
    email: string;
    phone: string;
    fax: string;
    city: string;
    owner: string;
    lastContact: Date;
}

export interface Deal {
    id: string;
    title: string;
    company: string;
    stage: string;
    value: number;
    owner: string;
}

export interface Activity {
    id: string;
    kind: string;
    subject: string;
    contact: string;
    due: Date;
}

const FIRST = ["Ana", "Ben", "Carla", "David", "Eva", "Filip", "Greta", "Hana", "Ivan", "Jana"];
const LAST = ["Novak", "Berg", "Costa", "Dvorak", "Ek", "Fischer", "Garcia", "Horak", "Ito"];
const COMPANIES = ["Acme", "Globex", "Initech", "Umbrella", "Stark", "Wayne", "Hooli", "Soylent"];
const CITIES = ["Prague", "Berlin", "Lisbon", "Oslo", "Vienna", "Madrid", "Dublin", "Warsaw"];
export const OWNERS = ["Ana", "Ben"] as const;
const STAGES = ["Lead", "Qualified", "Proposal", "Won", "Lost"];
const KINDS = ["Call", "Email", "Meeting", "Task"];
const SUBJECTS = ["Renewal", "Pricing", "Onboarding", "Follow-up", "Contract", "Demo"];

const DAY = 86_400_000;
const START = new Date(2026, 9, 1).getTime();
const digits = (random: () => number, n: number) =>
    Array.from({ length: n }, () => Math.floor(random() * 10)).join("");

export const makeContacts = (count: number): Contact[] => {
    const random = seededRandom(17);
    return Array.from({ length: count }, (_, i) => {
        const first = pick(random, FIRST);
        const last = pick(random, LAST);
        const company = pick(random, COMPANIES);
        return {
            id: \`C\${1001 + i}\`,
            name: \`\${first} \${last}\`,
            company,
            email: \`\${first}.\${last}@\${company.toLowerCase()}.example\`.toLowerCase(),
            phone: \`+420 \${digits(random, 3)} \${digits(random, 3)} \${digits(random, 3)}\`,
            fax:
                random() < 0.3
                    ? \`+420 2\${digits(random, 2)} \${digits(random, 3)} \${digits(random, 3)}\`
                    : "",
            city: pick(random, CITIES),
            owner: pick(random, OWNERS),
            lastContact: new Date(START + Math.floor(random() * 70) * DAY),
        };
    });
};

export const makeDeals = (count: number): Deal[] => {
    const random = seededRandom(23);
    return Array.from({ length: count }, (_, i) => ({
        id: \`D\${501 + i}\`,
        title: \`\${pick(random, SUBJECTS)} \${2027 + Math.floor(random() * 2)}\`,
        company: pick(random, COMPANIES),
        stage: pick(random, STAGES),
        value: Math.round(random() * 900 + 100) * 100,
        owner: pick(random, OWNERS),
    }));
};

export const makeActivities = (count: number): Activity[] => {
    const random = seededRandom(29);
    return Array.from({ length: count }, (_, i) => ({
        id: \`A\${301 + i}\`,
        kind: pick(random, KINDS),
        subject: pick(random, SUBJECTS),
        contact: \`\${pick(random, FIRST)} \${pick(random, LAST)}\`,
        due: new Date(START + Math.floor(random() * 90) * DAY),
    }));
};

const dateFormat = { dateStyle: "medium" } as const;

/** Version 1 of the app, and version 2: Company becomes Account, Fax goes. */
export const contactColumns = (version: number): GridColumnDef<Contact>[] => [
    textColumn<Contact>("name", { size: 160 }),
    version === 1
        ? textColumn<Contact>("company", { size: 130 })
        : textColumn<Contact>("company", { id: "account", header: "Account", size: 130 }),
    textColumn<Contact>("email", { size: 240 }),
    textColumn<Contact>("phone", { size: 150 }),
    ...(version === 1 ? [textColumn<Contact>("fax", { size: 150 })] : []),
    textColumn<Contact>("city", { size: 110 }),
    textColumn<Contact>("owner", { size: 90 }),
    dateColumn<Contact>("lastContact", {
        header: "Last contact",
        size: 140,
        locale: "en-US",
        format: dateFormat,
    }),
];

export const dealColumns: GridColumnDef<Deal>[] = [
    textColumn<Deal>("title", { size: 150 }),
    textColumn<Deal>("company", { size: 120 }),
    textColumn<Deal>("stage", { size: 110 }),
    numberColumn<Deal>("value", {
        size: 120,
        locale: "en-US",
        format: { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
    }),
    textColumn<Deal>("owner", { size: 90 }),
];

export const activityColumns: GridColumnDef<Activity>[] = [
    textColumn<Activity>("kind", { size: 100 }),
    textColumn<Activity>("subject", { size: 130 }),
    textColumn<Activity>("contact", { size: 150 }),
    dateColumn<Activity>("due", { size: 130, locale: "en-US", format: dateFormat }),
];

/** A saved layout with one column id renamed; slices it does not hold stay out. */
export const renameColumn = (state: PersistedState, from: string, to: string): PersistedState => {
    const id = (x: string) => (x === from ? to : x);
    const byId = <V>(record: Record<string, V>) =>
        Object.fromEntries(Object.entries(record).map(([k, v]) => [id(k), v]));
    const out: PersistedState = { ...state };
    if (state.sorting) out.sorting = state.sorting.map((s) => ({ ...s, id: id(s.id) }));
    if (state.columnFilters)
        out.columnFilters = state.columnFilters.map((f) => ({ ...f, id: id(f.id) }));
    if (state.columnOrder) out.columnOrder = state.columnOrder.map(id);
    if (state.columnVisibility) out.columnVisibility = byId(state.columnVisibility);
    if (state.columnSizing) out.columnSizing = byId(state.columnSizing);
    if (state.columnPinning)
        out.columnPinning = {
            start: state.columnPinning.start?.map(id),
            end: state.columnPinning.end?.map(id),
        };
    return out;
};
`;export{e as default};