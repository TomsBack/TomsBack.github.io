var e=`import { seededRandom } from "../../data/d3-random";

export const RESOURCES = [
    "Accounts",
    "Contacts",
    "Deals",
    "Quotes",
    "Invoices",
    "Payments",
    "Products",
    "Orders",
    "Shipments",
    "Returns",
    "Tickets",
    "Articles",
    "Reports",
    "Dashboards",
    "Users",
    "Roles",
    "Audit log",
    "Integrations",
    "Billing",
    "Settings",
] as const;
export const ACTIONS = [
    "View",
    "Create",
    "Edit",
    "Delete",
    "Export",
    "Import",
    "Approve",
    "Share",
    "Archive",
    "Admin",
] as const;
export const PERMISSION_COUNT = RESOURCES.length * ACTIONS.length;

const TEAMS = [
    "Sales",
    "Support",
    "Finance",
    "Engineering",
    "People",
    "Legal",
    "Marketing",
    "Operations",
    "Data",
    "Security",
];
const TITLES = [
    "intern",
    "associate",
    "specialist",
    "analyst",
    "lead",
    "manager",
    "director",
    "auditor",
    "contractor",
    "admin",
];
const REGIONS = ["EMEA", "Americas", "APAC", "Nordics", "Remote"];

// Teams lean on some resources: Sales on deals, Finance on invoices and payments, and so on.
const FOCUS: Record<string, readonly number[]> = {
    Sales: [0, 1, 2, 3, 7],
    Support: [1, 10, 11, 9],
    Finance: [4, 5, 18, 12],
    Engineering: [17, 19, 13, 16],
    People: [14, 15, 1],
    Legal: [3, 4, 16],
    Marketing: [1, 11, 12, 13],
    Operations: [6, 7, 8, 9],
    Data: [12, 13, 17],
    Security: [14, 15, 16, 19],
};

export interface Role {
    id: string;
    name: string;
    team: string;
    /** 1 where the role has the permission, by \`permissionIndex\`. */
    perms: Uint8Array;
    /** The last saved grants: cells that differ show as changed. */
    saved: Uint8Array;
}

export const permissionIndex = (resource: number, action: number) =>
    resource * ACTIONS.length + action;
export const permissionField = (index: number) => \`p\${index}\`;
export const permissionName = (index: number) =>
    \`\${RESOURCES[Math.floor(index / ACTIONS.length)]}: \${ACTIONS[index % ACTIONS.length]}\`;

/** 500 roles with seeded grants: the same on every load. */
export const makeRoles = (): Role[] => {
    const random = seededRandom(500);
    const roles: Role[] = [];
    for (const team of TEAMS)
        for (const [t, title] of TITLES.entries())
            for (const region of REGIONS) {
                const perms = new Uint8Array(PERMISSION_COUNT);
                const rank = t / (TITLES.length - 1);
                for (let r = 0; r < RESOURCES.length; r++) {
                    const focus = FOCUS[team].includes(r);
                    for (let a = 0; a < ACTIONS.length; a++) {
                        // View is common, Admin is rare; seniority and focus raise the odds.
                        const base = a === 0 ? 0.55 : a === 9 ? 0.03 : 0.22 - a * 0.012;
                        const odds = base + (focus ? 0.4 : 0) + rank * 0.15;
                        if (random() < odds) perms[permissionIndex(r, a)] = 1;
                    }
                }
                roles.push({
                    id: \`\${team}-\${title}-\${region}\`.toLowerCase(),
                    name: \`\${team} \${title}, \${region}\`,
                    team,
                    perms,
                    saved: perms,
                });
            }
    return roles;
};

export const grantedCount = (perms: Uint8Array) => {
    let n = 0;
    for (let i = 0; i < perms.length; i++) n += perms[i];
    return n;
};

/** Cells whose grant differs from the saved one. */
export const changedCount = (roles: readonly Role[]) => {
    let n = 0;
    for (const role of roles) {
        if (role.perms === role.saved) continue;
        for (let i = 0; i < role.perms.length; i++) if (role.perms[i] !== role.saved[i]) n++;
    }
    return n;
};
`;export{e as default};