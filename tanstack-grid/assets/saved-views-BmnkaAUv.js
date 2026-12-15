var e=`import { Box, Button, Chip, Link, Stack, TextField, Typography } from "@mui/material";
import { useEffect, useMemo, useRef, useState, type JSX } from "react";

import {
    clearGridPersistence,
    deserializeGridState,
    getGridPersistenceUsage,
    Grid,
    serializeGridState,
    type GridApi,
    type GridPersistenceUsage,
    type GridStateRestoreReport,
    type PersistedState,
    type PersistenceConfig,
} from "../../../index";
import { Choices, ControlBar, Progress, ValueRow } from "../../shell/controls";
import {
    activityColumns,
    contactColumns,
    dealColumns,
    makeActivities,
    makeContacts,
    makeDeals,
    OWNERS,
    renameColumn,
    type Contact,
} from "./crm";

const PREFIX = "tanstack-grid-demo-crm";
const VERSION_KEY = \`\${PREFIX}-version\`;
const GRIDS = [
    { id: "contacts", label: "Contacts" },
    { id: "deals", label: "Deals" },
    { id: "activities", label: "Activities" },
] as const;
type GridId = (typeof GRIDS)[number]["id"];
type User = (typeof OWNERS)[number];
const USERS = OWNERS.map((u) => ({ value: u, label: u }));

const gridKey = (user: User, grid: GridId) => \`\${PREFIX}-\${user}-\${grid}\`;
const viewsKey = (user: User) => \`\${PREFIX}-views-\${user}\`;

const contacts = makeContacts(2000);
const deals = makeDeals(300);
const activities = makeActivities(200);
const rowId = (row: { id: string }) => row.id;
const SMALL_FEATURES = { toolbar: false, selectionColumn: false } as const;
const CONTACT_FEATURES = { selectionColumn: false } as const;

// Blocked storage reads as nothing saved, as the grid itself does.
const read = (key: string): string | null => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const write = (key: string, value: string | null) => {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch {
        // A full or blocked storage keeps the demo running without saving.
    }
};

const readVersion = () => (read(VERSION_KEY) === "2" ? 2 : 1);

interface SavedView {
    name: string;
    /** \`serializeGridState\` text: keeps dates and sets. */
    state: string;
}
const readViews = (user: User): SavedView[] => {
    try {
        const list: unknown = JSON.parse(read(viewsKey(user)) ?? "[]");
        return Array.isArray(list) ? (list as SavedView[]) : [];
    } catch {
        return [];
    }
};

// Version 2 renamed Company to Account: saved layouts follow the rename. Fax is gone, and the
// grid drops what still names it on its own.
const migrateContacts: PersistenceConfig["migrate"] = (state, from) =>
    from === 1 ? renameColumn(state, "company", "account") : state;

const describe = (report: GridStateRestoreReport): string => {
    const parts = [\`Restored \${report.restored.join(", ") || "nothing"}\`];
    if (report.migrated.length) parts.push(\`Migrated \${report.migrated.join(", ")}\`);
    for (const d of report.dropped)
        parts.push(
            \`Dropped \${d.slice}\${d.columns ? \` (\${d.columns.join(", ")})\` : ""}: \${d.reason}\`,
        );
    return parts.join(" · ");
};

/** Storage use, read again twice a second: other tabs and every grid write here. */
const useUsage = (): GridPersistenceUsage => {
    const [usage, setUsage] = useState(() => getGridPersistenceUsage());
    useEffect(() => {
        const id = setInterval(() => setUsage(getGridPersistenceUsage()), 500);
        return () => clearInterval(id);
    }, []);
    return usage;
};

const nf = new Intl.NumberFormat("en-US");

export default function SavedViewsDemo(): JSX.Element {
    const [user, setUser] = useState<User>("Ana");
    const [version, setVersion] = useState(readVersion);
    const [mount, setMount] = useState(0);
    const [reports, setReports] = useState<Partial<Record<GridId, string>>>({});
    const [views, setViews] = useState(() => readViews("Ana"));
    const [viewName, setViewName] = useState("");
    const contactsApi = useRef<GridApi<Contact>>(null);
    const usage = useUsage();
    const sizes = new Map(usage.grids.map((g) => [g.key, g.bytes]));

    const configs = useMemo(() => {
        const config = (grid: GridId): PersistenceConfig => ({
            key: gridKey(user, grid),
            version,
            migrate: grid === "contacts" ? migrateContacts : undefined,
            syncTabs: true,
            debounceMs: 0,
            onStateRestore: (report) => setReports((all) => ({ ...all, [grid]: describe(report) })),
        });
        return {
            contacts: config("contacts"),
            deals: config("deals"),
            activities: config("activities"),
        };
    }, [user, version]);
    const contactCols = useMemo(() => contactColumns(version), [version]);
    const remount = \`\${user}-\${version}-\${mount}\`;

    const switchUser = (next: User) => {
        setUser(next);
        setViews(readViews(next));
        setReports({});
    };
    const update = () => {
        write(VERSION_KEY, "2");
        setReports({});
        setVersion(2);
    };
    const reset = () => {
        for (const u of OWNERS) {
            for (const g of GRIDS) clearGridPersistence({ key: gridKey(u, g.id) });
            write(viewsKey(u), null);
        }
        write(VERSION_KEY, null);
        setViews([]);
        setReports({});
        setVersion(1);
        setMount((n) => n + 1);
    };
    const saveView = () => {
        const name = viewName.trim();
        const api = contactsApi.current;
        if (!name || !api) return;
        const { sorting, columnFilters, columnVisibility, columnOrder } = api.getState();
        const state: PersistedState = { sorting, columnFilters, columnVisibility, columnOrder };
        const next = [
            ...views.filter((v) => v.name !== name),
            { name, state: serializeGridState(state) },
        ];
        write(viewsKey(user), JSON.stringify(next));
        setViews(next);
        setViewName("");
    };
    const removeView = (name: string) => {
        const next = views.filter((v) => v.name !== name);
        write(viewsKey(user), JSON.stringify(next));
        setViews(next);
    };
    const applyView = (view: SavedView) =>
        contactsApi.current?.restoreState(deserializeGridState(view.state));

    return (
        <Box>
            <ControlBar>
                <Choices label="User" value={user} options={USERS} onChange={switchUser} />
                <ValueRow label="App version" value={version} />
                <Button size="small" variant="outlined" disabled={version === 2} onClick={update}>
                    Update app
                </Button>
                <Button size="small" onClick={reset}>
                    Reset demo
                </Button>
                <Link
                    href={globalThis.location?.href}
                    target="_blank"
                    rel="noopener"
                    variant="body2"
                >
                    Open in another tab
                </Link>
            </ControlBar>
            <Stack
                direction="row"
                useFlexGap
                sx={{ flexWrap: "wrap", alignItems: "center", gap: 1, mb: 1.5 }}
            >
                <TextField
                    size="small"
                    label="View name"
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveView()}
                />
                <Button
                    size="small"
                    variant="contained"
                    disabled={!viewName.trim()}
                    onClick={saveView}
                >
                    Save view
                </Button>
                <Box
                    component="ul"
                    aria-label="Saved views"
                    sx={{ display: "flex", gap: 1, m: 0, p: 0, listStyle: "none" }}
                >
                    {views.map((view) => (
                        <li key={view.name}>
                            <Chip
                                label={view.name}
                                onClick={() => applyView(view)}
                                onDelete={() => removeView(view.name)}
                            />
                        </li>
                    ))}
                </Box>
            </Stack>
            <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                Contacts
            </Typography>
            <Grid
                key={remount}
                aria-label="Contacts"
                apiRef={contactsApi}
                data={contacts}
                columns={contactCols}
                getRowId={rowId}
                persistence={configs.contacts}
                features={CONTACT_FEATURES}
                initialPageSize={10}
                height={460}
            />
            <Stack direction={{ xs: "column", md: "row" }} useFlexGap sx={{ gap: 2, mt: 2 }}>
                <Box component="section" aria-labelledby="crm-deals" sx={{ flex: 1, minWidth: 0 }}>
                    <Typography id="crm-deals" variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                        Deals
                    </Typography>
                    <Grid
                        key={remount}
                        aria-label="Deals"
                        data={deals}
                        columns={dealColumns}
                        getRowId={rowId}
                        persistence={configs.deals}
                        features={SMALL_FEATURES}
                        initialPageSize={5}
                        height={300}
                    />
                </Box>
                <Box
                    component="section"
                    aria-labelledby="crm-activities"
                    sx={{ flex: 1, minWidth: 0 }}
                >
                    <Typography
                        id="crm-activities"
                        variant="subtitle2"
                        component="h2"
                        sx={{ mb: 1 }}
                    >
                        Activities
                    </Typography>
                    <Grid
                        key={remount}
                        aria-label="Activities"
                        data={activities}
                        columns={activityColumns}
                        getRowId={rowId}
                        persistence={configs.activities}
                        features={SMALL_FEATURES}
                        initialPageSize={5}
                        height={300}
                    />
                </Box>
                <Stack component="section" aria-label="Saved state" sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                        Saved state
                    </Typography>
                    <Progress label="Bytes used" done={usage.usedBytes} total={usage.budgetBytes} />
                    {GRIDS.map((g) => {
                        const bytes = sizes.get(gridKey(user, g.id));
                        return (
                            <ValueRow
                                key={g.id}
                                label={\`\${g.label} bytes\`}
                                value={bytes === undefined ? "Not saved" : \`\${nf.format(bytes)} B\`}
                            />
                        );
                    })}
                    {GRIDS.map((g) =>
                        reports[g.id] ? (
                            <ValueRow
                                key={g.id}
                                label={\`\${g.label} restore\`}
                                value={reports[g.id]}
                            />
                        ) : null,
                    )}
                </Stack>
            </Stack>
        </Box>
    );
}
`;export{e as default};