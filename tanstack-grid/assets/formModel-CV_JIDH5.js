var e=`export interface Contact {
    id: string;
    name: string;
    role: string;
    email: string;
    phone: string;
    primary: boolean;
}

export interface LineItem {
    id: string;
    product: string;
    qty: number | null;
    price: number | null;
}

export interface Tag {
    id: string;
    tag: string;
}

export interface ClientForm {
    name: string;
    email: string;
    contacts: Contact[];
    lines: LineItem[];
    tags: Tag[];
}

export type GridFieldName = "contacts" | "lines" | "tags";
export type FieldName = "name" | "email" | GridFieldName;

export const FIELD_LABELS: Record<FieldName, string> = {
    name: "Name",
    email: "Email",
    contacts: "Contacts",
    lines: "Standing order",
    tags: "Tags",
};

export const ROLES = ["Owner", "Buyer", "Accounts", "Support"];
export const PRICES: Record<string, number> = {
    "Paper A4": 6.5,
    "Toner black": 48,
    "Toner color": 72,
    Stapler: 14,
    Notebook: 3.2,
    "Pens, box": 9.9,
    Folders: 7.5,
    Labels: 11,
};
export const PRODUCTS = Object.keys(PRICES);
export const MAX_TAGS = 8;

export const INITIAL_FORM: ClientForm = {
    name: "Harbor Supply Co.",
    email: "office@harborsupply.example",
    contacts: [
        {
            id: "c1",
            name: "Mara Quinn",
            role: "Owner",
            email: "mara@harborsupply.example",
            phone: "+1 555 0140",
            primary: true,
        },
        {
            id: "c2",
            name: "Theo Park",
            role: "Buyer",
            email: "theo@harborsupply.example",
            phone: "",
            primary: false,
        },
        {
            id: "c3",
            name: "Lena Ortiz",
            role: "Accounts",
            email: "",
            phone: "+1 555 0177",
            primary: false,
        },
    ],
    lines: [
        { id: "l1", product: "Paper A4", qty: 40, price: 6.5 },
        { id: "l2", product: "Toner black", qty: 6, price: 48 },
        { id: "l3", product: "Pens, box", qty: 12, price: 9.9 },
        { id: "l4", product: "Labels", qty: 5, price: 11 },
    ],
    tags: [
        { id: "t1", tag: "Wholesale" },
        { id: "t2", tag: "Net 30" },
        { id: "t3", tag: "Harbor district" },
    ],
};

/** One problem: on a whole field, or on a cell of a grid row. */
export interface Issue {
    field: FieldName;
    message: string;
    rowId?: string;
    column?: string;
}

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const blank = (s: string) => s.trim() === "";

const contactIssues = (contacts: readonly Contact[]): Issue[] => {
    const issues: Issue[] = [];
    if (contacts.length === 0) issues.push({ field: "contacts", message: "Need 1 contact" });
    for (const c of contacts) {
        const at = (column: string, message: string) =>
            issues.push({ field: "contacts", rowId: c.id, column, message });
        if (blank(c.name)) at("name", "Need a name");
        if (!blank(c.email) && !EMAIL.test(c.email.trim())) at("email", "Need a valid email");
        // A row rule: one of two cells.
        if (blank(c.email) && blank(c.phone)) {
            at("email", "Need email or phone");
            at("phone", "Need email or phone");
        }
    }
    const primaries = contacts.filter((c) => c.primary).length;
    if (contacts.length > 0 && primaries !== 1)
        issues.push({
            field: "contacts",
            message: primaries === 0 ? "Need 1 primary contact" : "Only 1 primary contact",
        });
    return issues;
};

const lineIssues = (lines: readonly LineItem[]): Issue[] => {
    const issues: Issue[] = [];
    if (lines.length === 0) issues.push({ field: "lines", message: "Need 1 line" });
    const seen = new Set<string>();
    for (const l of lines) {
        const at = (column: string, message: string) =>
            issues.push({ field: "lines", rowId: l.id, column, message });
        if (blank(l.product)) at("product", "Need a product");
        else if (seen.has(l.product)) at("product", "Duplicate product");
        seen.add(l.product);
        if (l.qty === null) at("qty", "Need a quantity");
        if (l.price === null) at("price", "Need a price");
    }
    return issues;
};

const tagIssues = (tags: readonly Tag[]): Issue[] => {
    const issues: Issue[] = [];
    const seen = new Set<string>();
    for (const t of tags) {
        const key = t.tag.trim().toLowerCase();
        if (key === "")
            issues.push({ field: "tags", rowId: t.id, column: "tag", message: "Need a tag" });
        else if (seen.has(key))
            issues.push({ field: "tags", rowId: t.id, column: "tag", message: "Duplicate tag" });
        seen.add(key);
    }
    if (tags.length > MAX_TAGS) issues.push({ field: "tags", message: \`At most \${MAX_TAGS} tags\` });
    return issues;
};

/** Every problem of the form, in the order the form shows its fields and rows. */
export const validate = (form: ClientForm): Issue[] => {
    const issues: Issue[] = [];
    if (blank(form.name)) issues.push({ field: "name", message: "Need a name" });
    if (!EMAIL.test(form.email.trim()))
        issues.push({ field: "email", message: "Need a valid email" });
    return [
        ...issues,
        ...contactIssues(form.contacts),
        ...lineIssues(form.lines),
        ...tagIssues(form.tags),
    ];
};

/** Cells whose value differs from the initial row with the same id; new rows count whole. */
export const changedCells = <T extends { id: string }>(
    rows: readonly T[],
    initial: readonly T[],
    columns: readonly (keyof T & string)[],
): { id: string; field: string }[] => {
    const before = new Map(initial.map((r) => [r.id, r]));
    const changed: { id: string; field: string }[] = [];
    for (const row of rows) {
        const was = before.get(row.id);
        for (const field of columns)
            if (!was || !Object.is(was[field], row[field])) changed.push({ id: row.id, field });
    }
    return changed;
};

let nextId = 1;
export const newId = (prefix: string): string => \`\${prefix}-new-\${nextId++}\`;
`;export{e as default};