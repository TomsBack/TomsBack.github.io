var e=`import { Box } from "@mui/material";
import { useState, type JSX } from "react";

import {
    Grid,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridRowOrderChangeParams,
    type GridState,
} from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";
import { Choices, ControlBar } from "../../shell/controls";

interface OrgUnit {
    id: string;
    name: string;
    role: string;
    location: string;
    headcount: number;
    budget: number;
    children?: OrgUnit[];
}

const DEPARTMENTS = ["Engineering", "Sales", "Marketing", "Finance", "Operations", "Support"];
const TEAMS = ["Platform", "Mobile", "Web", "Data", "Field", "Partners", "Brand", "Growth"];
const FIRST = ["Ana", "Ben", "Chloe", "David", "Eva", "Filip", "Greta", "Hugo", "Iris", "Jonas"];
const LAST = ["Novak", "Berg", "Silva", "Kowal", "Meyer", "Ricci", "Dvorak", "Lind"];
const ROLES = ["Engineer", "Analyst", "Designer", "Specialist", "Coordinator"];
const CITIES = ["Prague", "Berlin", "Lisbon", "Oslo", "Vienna"];

const makeOrg = (): OrgUnit[] => {
    const random = seededRandom(7);
    const person = (id: string): OrgUnit => ({
        id,
        name: \`\${pick(random, FIRST)} \${pick(random, LAST)}\`,
        role: pick(random, ROLES),
        location: pick(random, CITIES),
        headcount: 1,
        budget: 40_000 + Math.round(random() * 60) * 1_000,
    });
    const unit = (id: string, name: string, role: string, children: OrgUnit[]): OrgUnit => ({
        id,
        name,
        role,
        location: children[0]?.location ?? "",
        headcount: children.reduce((sum, c) => sum + c.headcount, 0),
        budget: children.reduce((sum, c) => sum + c.budget, 0),
        children,
    });
    return DEPARTMENTS.map((dept, d) => {
        const teamCount = 2 + Math.floor(random() * 3);
        const teams = Array.from({ length: teamCount }, (_, t) => {
            const people = Array.from({ length: 3 + Math.floor(random() * 6) }, (_, p) =>
                person(\`\${d}.\${t}.\${p}\`),
            );
            return unit(\`\${d}.\${t}\`, \`\${pick(random, TEAMS)} team\`, "Team", people);
        });
        return unit(String(d), dept, "Department", teams);
    });
};

const org = makeOrg();
const DEPARTMENT_IDS = Object.fromEntries(org.map((d) => [d.id, true]));

/** The same people as flat rows with a path; departments and teams have no row of their own. */
interface Person extends OrgUnit {
    path: string[];
}
const flatPeople = (): Person[] => {
    const out: Person[] = [];
    for (const dept of org) {
        const seen = new Map<string, number>();
        for (const team of dept.children ?? []) {
            // Two teams of one name in a department would share a path.
            const n = (seen.get(team.name) ?? 0) + 1;
            seen.set(team.name, n);
            const teamName = n > 1 ? \`\${team.name} \${n}\` : team.name;
            for (const p of team.children ?? [])
                out.push({ ...p, path: [dept.name, teamName, p.name] });
        }
    }
    return out;
};
const people = flatPeople();
const personPath = (p: Person) => p.path;
const PATH_DEPARTMENT_IDS = Object.fromEntries(
    org.map((d) => [\`auto-generated-row-\${d.name}\`, true]),
);
const PATH_COLUMNS: GridColumnDef<Person>[] = [
    textColumn<Person>("role", { size: 130 }),
    textColumn<Person>("location", { size: 120 }),
    numberColumn<Person>("budget", {
        size: 140,
        format: { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
    }),
];
const GROUP_COLUMN = { header: "Unit", size: 300 };

const SOURCES = [
    { value: "nested", label: "Nested" },
    { value: "paths", label: "Paths" },
] as const;
type Source = (typeof SOURCES)[number]["value"];

const columns: GridColumnDef<OrgUnit>[] = [
    textColumn<OrgUnit>("name", { size: 260 }),
    textColumn<OrgUnit>("role", { size: 130 }),
    textColumn<OrgUnit>("location", { size: 120 }),
    numberColumn<OrgUnit>("headcount", { header: "People", size: 100 }),
    numberColumn<OrgUnit>("budget", {
        size: 140,
        format: { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
    }),
];

const unitId = (u: OrgUnit) => u.id;
const subUnits = (u: OrgUnit) => u.children;
const FEATURES = { selectionColumn: false, pagination: false } as const;

const LEVELS = [
    { value: "none", label: "Collapsed" },
    { value: "departments", label: "Departments" },
    { value: "all", label: "All" },
] as const;
type Level = (typeof LEVELS)[number]["value"];
const EXPANDED: Record<Source, Record<Level, GridState["expanded"]>> = {
    nested: { none: {}, departments: DEPARTMENT_IDS, all: true },
    paths: { none: {}, departments: PATH_DEPARTMENT_IDS, all: true },
};

/** The tree with row \`rowId\` moved under \`newParent\` (null: the top) as its child \`targetIndex\`. */
const moveUnit = (
    units: OrgUnit[],
    { rowId, newParent, targetIndex }: GridRowOrderChangeParams,
): OrgUnit[] => {
    let moved: OrgUnit | undefined;
    const without = (list: OrgUnit[]): OrgUnit[] =>
        list.flatMap((u) => {
            if (u.id === rowId) {
                moved = u;
                return [];
            }
            return u.children ? [{ ...u, children: without(u.children) }] : [u];
        });
    const rest = without(units);
    if (!moved) return units;
    const insert = (list: OrgUnit[]) => [
        ...list.slice(0, targetIndex),
        moved!,
        ...list.slice(targetIndex),
    ];
    const into = (list: OrgUnit[]): OrgUnit[] => {
        if (newParent == null) return insert(list);
        return list.map((u) =>
            u.id === newParent
                ? { ...u, children: insert(u.children ?? []) }
                : u.children
                  ? { ...u, children: into(u.children) }
                  : u,
        );
    };
    return into(rest);
};

export default function TreeDataDemo(): JSX.Element {
    const [units, setUnits] = useState(org);
    const moveRow = (move: GridRowOrderChangeParams) => setUnits((tree) => moveUnit(tree, move));
    const [source, setSource] = useState<Source>("nested");
    const [expanded, setExpanded] = useState<GridState["expanded"]>(DEPARTMENT_IDS);
    const levels = EXPANDED[source];
    const level = LEVELS.find((l) => levels[l.value] === expanded)?.value ?? "departments";
    const pickSource = (next: Source) => {
        setSource(next);
        setExpanded(EXPANDED[next][level]);
    };
    return (
        <Box>
            <ControlBar>
                <Choices label="Rows" value={source} options={SOURCES} onChange={pickSource} />
                <Choices
                    label="Expanded"
                    value={level}
                    options={LEVELS}
                    onChange={(next) => setExpanded(levels[next])}
                />
            </ControlBar>
            {source === "nested" ? (
                <Grid
                    data={units}
                    columns={columns}
                    getRowId={unitId}
                    getSubRows={subUnits}
                    expanded={expanded}
                    onExpandedChange={setExpanded}
                    rowReordering
                    onRowParentChange={moveRow}
                    onRowOrderChange={moveRow}
                    groupRowsSticky
                    features={FEATURES}
                    height={520}
                />
            ) : (
                <Grid
                    data={people}
                    columns={PATH_COLUMNS}
                    getRowId={unitId}
                    getTreeDataPath={personPath}
                    groupingColDef={GROUP_COLUMN}
                    expanded={expanded}
                    onExpandedChange={setExpanded}
                    features={FEATURES}
                    height={520}
                />
            )}
        </Box>
    );
}
`;export{e as default};