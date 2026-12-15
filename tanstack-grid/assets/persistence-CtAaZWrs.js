var e=`import {
    Button,
    FormControlLabel,
    Stack,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useState } from "react";

import Grid, {
    clearGridPersistence,
    DEFAULT_PERSISTED_KEYS,
    getGridPersistenceUsage,
    localStorageAdapter,
    numberColumn,
    readPersistedState,
    sessionStorageAdapter,
    textColumn,
    type GridColumnDef,
    type GridPersistenceUsage,
    type PersistedState,
    type PersistenceConfig,
    type StorageAdapter,
} from "../../../index";
import { ControlBar, LabeledControl, Progress, ValueRow } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const rows = makeEmployees(200);

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", { size: 170 }),
    textColumn("department", { size: 150 }),
    textColumn("country", { size: 120 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
];
const HEADERS = new Map(columns.map((c) => [c.id!, String(c.header)]));

const KEY = "tanstack-grid-demo-persistence";
type StorageId = "local" | "session";

/** Reports writes, so the saved values and sizes show next to the grids. */
const watched = (base: StorageAdapter, budgetBytes?: number) => {
    const listeners = new Set<() => void>();
    let queued = false;
    // One report after a batch: entries first, then the index.
    const changed = () => {
        if (queued) return;
        queued = true;
        setTimeout(() => {
            queued = false;
            for (const l of listeners) l();
        });
    };
    const storage: StorageAdapter = {
        budgetBytes,
        get: base.get,
        set: (k, v) => {
            base.set(k, v);
            changed();
        },
        remove: (k) => {
            base.remove(k);
            changed();
        },
    };
    return { storage, listeners, changed };
};
type Watched = ReturnType<typeof watched>;

const STORAGES: Record<StorageId, Watched> = {
    local: watched(localStorageAdapter),
    session: watched(sessionStorageAdapter),
};

const memoryMap = new Map<string, string>();
// A tiny budget, so a fourth sorted grid pushes out the one sorted longest ago.
const BUDGET_BYTES = 800;
const BUDGET = watched(
    {
        get: (k) => memoryMap.get(k) ?? null,
        set: (k, v) => void memoryMap.set(k, v),
        remove: (k) => void memoryMap.delete(k),
    },
    BUDGET_BYTES,
);
const TEAMS = ["A", "B", "C", "D"];
const teamKey = (team: string) => \`team-\${team.toLowerCase()}\`;
const teamColumns: GridColumnDef<Employee>[] = [
    textColumn("name", { id: "member", header: "Member" }),
    textColumn("department", { id: "unit", header: "Unit" }),
];
const teamRows = rows.slice(0, 6);
const TEAM_FEATURES = { toolbar: false, pagination: false } as const;

const SAVED_SLICES: PersistenceConfig["include"] = ["sorting", "columnVisibility", "rowSelection"];

// Blocked storage or a damaged entry reads as nothing saved, as Grid itself does.
const readSaved = (storageId: StorageId): PersistedState =>
    readPersistedState({ key: KEY, storage: STORAGES[storageId].storage, include: SAVED_SLICES });

interface Saved {
    sort: string;
    hidden: string;
}

// What the stored state says, read back the way a second visit would see it.
const describe = (state: PersistedState): Saved => {
    const sort = (state.sorting ?? [])
        .map((s) => \`\${HEADERS.get(s.id) ?? s.id} \${s.desc ? "▼" : "▲"}\`)
        .join(", ");
    const hidden = Object.entries(state.columnVisibility ?? {})
        .filter(([, visible]) => !visible)
        .map(([id]) => HEADERS.get(id) ?? id)
        .join(", ");
    return { sort: sort || "None", hidden: hidden || "None" };
};

const nf = new Intl.NumberFormat("en-US");

/** Usage of one storage, read again after each of its writes. */
const useUsage = (watch: Watched): GridPersistenceUsage => {
    const read = useCallback(() => getGridPersistenceUsage(watch.storage), [watch]);
    const [usage, setUsage] = useState(read);
    useEffect(() => {
        const update = () => setUsage(read());
        watch.listeners.add(update);
        update();
        return () => void watch.listeners.delete(update);
    }, [watch, read]);
    return usage;
};

function UsageList({ usage, keys }: { usage: GridPersistenceUsage; keys?: string[] }) {
    const sizes = new Map(usage.grids.map((g) => [g.key, g.bytes]));
    return (
        <Stack useFlexGap sx={{ gap: 0.5 }}>
            <Progress label="Bytes used" done={usage.usedBytes} total={usage.budgetBytes} />
            {(keys ?? [...sizes.keys()]).map((key) => {
                const bytes = sizes.get(key);
                return (
                    <ValueRow
                        key={key}
                        label={key}
                        value={bytes === undefined ? "Not saved" : \`\${nf.format(bytes)} B\`}
                    />
                );
            })}
        </Stack>
    );
}

export default function PersistenceDemo() {
    const [storageId, setStorageId] = useState<StorageId>("local");
    const [withSelection, setWithSelection] = useState(() => "rowSelection" in readSaved("local"));
    const [mount, setMount] = useState(0);
    const [saved, setSaved] = useState(() => describe(readSaved("local")));
    const watch = STORAGES[storageId];
    const usage = useUsage(watch);
    const budgetUsage = useUsage(BUDGET);

    useEffect(() => {
        const update = () => setSaved(describe(readSaved(storageId)));
        watch.listeners.add(update);
        return () => void watch.listeners.delete(update);
    }, [watch, storageId]);

    const config = useMemo<PersistenceConfig>(
        () => ({
            key: KEY,
            storage: watch.storage,
            debounceMs: 0,
            // Selection is opt-in: the default set leaves it out.
            include: withSelection
                ? [...DEFAULT_PERSISTED_KEYS, "density", "rowSelection"]
                : undefined,
        }),
        [watch, withSelection],
    );

    const switchStorage = (next: StorageId) => {
        const state = readSaved(next);
        setStorageId(next);
        setWithSelection("rowSelection" in state);
        setSaved(describe(state));
    };
    const clearSaved = () => {
        clearGridPersistence({ key: KEY, storage: watch.storage });
        setSaved(describe({}));
        setMount((n) => n + 1);
        watch.changed();
    };

    return (
        <>
            <ControlBar>
                <LabeledControl id="persistence-storage" label="Storage">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            aria-labelledby={labelId}
                            value={storageId}
                            onChange={(_, next: StorageId | null) => next && switchStorage(next)}
                        >
                            <ToggleButton value="local">Local</ToggleButton>
                            <ToggleButton value="session">Session</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                <FormControlLabel
                    label="Save selection"
                    control={
                        <Switch
                            checked={withSelection}
                            onChange={(_, on) => setWithSelection(on)}
                        />
                    }
                />
                <Button size="small" variant="outlined" onClick={clearSaved}>
                    Clear saved state
                </Button>
            </ControlBar>
            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 3, mb: 1.5 }}>
                <ValueRow label="Saved sort" value={saved.sort} />
                <ValueRow label="Saved hidden columns" value={saved.hidden} />
            </Stack>
            <Grid
                // A new storage or slice list is a new seed, so the grid mounts again.
                key={\`\${storageId}-\${withSelection}-\${mount}\`}
                data={rows}
                columns={columns}
                getRowId={employeeId}
                persistence={config}
                initialPageSize={25}
                height={420}
            />
            <Stack direction={{ xs: "column", md: "row" }} useFlexGap sx={{ gap: 4, mt: 3 }}>
                <Stack component="section" aria-label="Saved grids" sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                        {storageId === "local" ? "Local storage" : "Session storage"}
                    </Typography>
                    <UsageList usage={usage} />
                </Stack>
                <Stack component="section" aria-label="Team grids" sx={{ flex: 2, minWidth: 0 }}>
                    <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                        Team grids, {nf.format(BUDGET_BYTES)} B budget
                    </Typography>
                    <UsageList usage={budgetUsage} keys={TEAMS.map(teamKey)} />
                    <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1.5, mt: 1 }}>
                        {TEAMS.map((team) => (
                            <Stack key={team} sx={{ width: 260 }}>
                                <Typography variant="caption">Team {team}</Typography>
                                <Grid
                                    aria-label={\`Team \${team}\`}
                                    data={teamRows}
                                    columns={teamColumns}
                                    getRowId={employeeId}
                                    persistence={{
                                        key: teamKey(team),
                                        storage: BUDGET.storage,
                                        debounceMs: 0,
                                    }}
                                    features={TEAM_FEATURES}
                                    height={150}
                                />
                            </Stack>
                        ))}
                    </Stack>
                </Stack>
            </Stack>
        </>
    );
}
`;export{e as default};