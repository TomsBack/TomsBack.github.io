var e=`import {
    createGridColumnHelper,
    dateColumn,
    memoizedFormatter,
    numberColumn,
    textColumn,
    type GridColumnDef,
} from "../../../index";
import { DEPARTMENTS, LOCATIONS, type Employee, type OrgRow } from "./peopleData";
import { PEOPLE_TEXT, word, type Lang, type PeopleText, type Role } from "./peopleText";

const LEVELS = ["CEO", "VP", "Director", "Manager", "Lead", "Senior", "Mid", "Junior"];
const MANAGER_FIELDS = new Set(["title", "team", "location", "phone"]);
/** The department a manager role may edit. */
export const MANAGED_DEPARTMENT = "Engineering";

/** Whether \`role\` may change \`field\` of \`person\`. */
export const canEdit = (role: Role, field: string, person: Employee): boolean => {
    if (role === "hr") return field !== "managerName";
    if (role === "manager")
        return (
            MANAGER_FIELDS.has(field) &&
            person.department === MANAGED_DEPARTMENT &&
            person.level !== "VP"
        );
    return false;
};

/** Whether \`role\` may move people to another manager. */
export const canMove = (role: Role, person: Employee): boolean =>
    role === "hr" || (role === "manager" && canEdit(role, "title", person));

export const EDITABLE_FIELDS: Record<Role, readonly (keyof PeopleText)[]> = {
    employee: [],
    manager: ["title", "team", "location", "phone"],
    hr: [
        "name",
        "email",
        "phone",
        "title",
        "department",
        "team",
        "level",
        "location",
        "startDate",
        "salary",
    ],
};

const initials = (name: string) => {
    const [a = "", b = ""] = name.split(" ");
    return (a[0] ?? "") + (b[0] ?? "");
};
const hue = (name: string) => {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
    return Math.abs(h) % 6;
};

/** Round initials with a presence dot; plain spans, so a row costs no MUI components. */
export function PersonBadge({
    name,
    presence,
    label,
    size = "small",
}: {
    name: string;
    presence: string;
    label: string;
    size?: "small" | "large";
}) {
    return (
        <span className={\`people-avatar people-hue-\${hue(name)} people-\${size}\`}>
            {initials(name)}
            <span
                className={\`people-dot people-\${presence}\`}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a shape with a spoken name, not a picture
                role="img"
                aria-label={label}
            />
        </span>
    );
}

const helper = createGridColumnHelper<OrgRow>();

export function peopleColumns(
    lang: Lang,
    role: Role,
    validate: {
        name: (v: unknown) => string | undefined;
        email: (v: unknown) => string | undefined;
        salary: (v: unknown) => string | undefined;
    },
): GridColumnDef<OrgRow>[] {
    const t = PEOPLE_TEXT[lang];
    const presenceText: Record<string, string> = {
        online: t.online,
        away: t.away,
        busy: t.busy,
        offline: t.offlineStatus,
    };
    const edit = (field: string) => (p: OrgRow) => canEdit(role, field, p);
    const translated = (info: { getValue: () => unknown }) =>
        word(lang, String(info.getValue() ?? ""));
    const eur = { style: "currency", currency: "EUR", maximumFractionDigits: 0 } as const;
    const count = memoizedFormatter<number, string>((n) => n.toLocaleString(t.tag));
    return [
        helper.group({
            id: "person",
            header: t.person,
            columns: [
                textColumn<OrgRow>("name", {
                    header: t.name,
                    size: 280,
                    cell: (info) => {
                        if (info.row.getIsGrouped()) return null;
                        const p = info.row.original;
                        return (
                            <span className="people-name">
                                <PersonBadge
                                    name={p.name}
                                    presence={p.presence}
                                    label={presenceText[p.presence]}
                                />
                                <span className="people-name-text">{p.name}</span>
                            </span>
                        );
                    },
                    meta: { editable: edit("name"), validate: validate.name },
                }),
                textColumn<OrgRow>("email", {
                    header: t.email,
                    size: 250,
                    meta: { editable: edit("email"), validate: validate.email },
                }),
                textColumn<OrgRow>("phone", {
                    header: t.phone,
                    size: 150,
                    meta: { editable: edit("phone") },
                }),
            ],
        }),
        helper.group({
            id: "job",
            header: t.job,
            columns: [
                textColumn<OrgRow>("title", {
                    header: t.title,
                    size: 190,
                    meta: { editable: edit("title") },
                }),
                textColumn<OrgRow>("department", {
                    header: t.department,
                    size: 140,
                    cell: translated,
                    meta: {
                        editable: edit("department"),
                        editorOptions: DEPARTMENTS,
                        getOptionLabel: (v: string) => word(lang, v),
                    },
                }),
                textColumn<OrgRow>("team", {
                    header: t.team,
                    size: 140,
                    meta: { editable: edit("team") },
                }),
                textColumn<OrgRow>("level", {
                    header: t.level,
                    size: 110,
                    meta: { editable: edit("level"), editorOptions: LEVELS },
                }),
                textColumn<OrgRow>("managerName", { header: t.reportsTo, size: 170 }),
            ],
        }),
        helper.group({
            id: "place",
            header: t.location,
            columns: [
                textColumn<OrgRow>("location", {
                    header: t.location,
                    size: 130,
                    cell: translated,
                    meta: {
                        editable: edit("location"),
                        editorOptions: LOCATIONS,
                        getOptionLabel: (v: string) => word(lang, v),
                    },
                }),
                dateColumn<OrgRow>("startDate", {
                    header: t.startDate,
                    size: 140,
                    locale: t.tag,
                    meta: { editable: edit("startDate") },
                }),
            ],
        }),
        helper.group({
            id: "pay",
            header: t.pay,
            columns: [
                numberColumn<OrgRow>("salary", {
                    header: t.salary,
                    size: 140,
                    locale: t.tag,
                    format: eur,
                    aggregationFn: "sum",
                    meta: { editable: edit("salary"), validate: validate.salary, footer: "sum" },
                }),
                numberColumn<OrgRow>("headcount", {
                    header: t.headcount,
                    size: 120,
                    enableGrouping: false,
                    cell: (info) =>
                        info.row.getIsGrouped() || info.row.original.headcount === 1
                            ? null
                            : count(info.getValue() as number),
                }),
                numberColumn<OrgRow>("orgPay", {
                    header: t.orgPay,
                    size: 160,
                    locale: t.tag,
                    format: eur,
                    enableGrouping: false,
                }),
            ],
        }),
    ] as GridColumnDef<OrgRow>[];
}
`;export{e as default};