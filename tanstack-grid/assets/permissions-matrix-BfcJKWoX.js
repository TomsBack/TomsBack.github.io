var e=`import { Button, Checkbox, Stack, TextField } from "@mui/material";
import {
    createContext,
    use,
    useCallback,
    useMemo,
    useRef,
    useState,
    type JSX,
    type ReactNode,
} from "react";

import Grid, {
    booleanColumn,
    contains,
    createGridColumnHelper,
    matchRules,
    numberColumn,
    textColumn,
    useGridApiRef,
    type CellEditCommit,
    type GridCellParams,
    type GridCellValueChange,
    type GridColumn,
    type GridColumnDef,
    type GridRow,
    type GridState,
    type GridTable,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import {
    ACTIONS,
    changedCount,
    grantedCount,
    makeRoles,
    PERMISSION_COUNT,
    permissionField,
    permissionIndex,
    permissionName,
    RESOURCES,
    type Role,
} from "./matrix";
import "./permissionsMatrix.css";

/** What header and role checkboxes need from the demo: writes and the shown permissions. */
interface Matrix {
    setCells: (changes: GridCellValueChange[]) => void;
    /** Indexes of the permission columns shown. */
    shown: readonly number[];
}
const MatrixContext = createContext<Matrix | null>(null);

const indexOf = (field: string) => (field.startsWith("p") ? Number(field.slice(1)) : -1);
const nf = new Intl.NumberFormat("en-US");

function TriState({
    on,
    total,
    label,
    onToggle,
    children,
}: {
    on: number;
    total: number;
    label: string;
    onToggle: (grant: boolean) => void;
    children?: ReactNode;
}) {
    const all = total > 0 && on === total;
    return (
        <span className="pm-tri">
            <Checkbox
                size="small"
                className="pm-check"
                checked={all}
                indeterminate={on > 0 && !all}
                disabled={total === 0}
                tabIndex={-1}
                slotProps={{ input: { "aria-label": label } }}
                // Mixed or empty grants all; full clears all.
                onChange={() => onToggle(!all)}
            />
            {children}
        </span>
    );
}

/** Grants or clears permissions for the roles the grid shows now. */
const changesFor = (
    rows: readonly GridRow<Role>[],
    indexes: readonly number[],
    grant: boolean,
): GridCellValueChange[] => {
    const out: GridCellValueChange[] = [];
    for (const row of rows)
        for (const i of indexes)
            if ((row.original.perms[i] === 1) !== grant)
                out.push({ id: row.id, field: permissionField(i), value: grant });
    return out;
};

const countOn = (rows: readonly GridRow<Role>[], indexes: readonly number[]) => {
    let on = 0;
    for (const row of rows) for (const i of indexes) on += row.original.perms[i];
    return on;
};

/** A permission's header: its action and a box over every role shown. */
function PermissionHeader({ table, column }: { table: GridTable<Role>; column: GridColumn<Role> }) {
    const matrix = use(MatrixContext)!;
    const index = indexOf(column.id);
    // Header renderers render again whenever rows or filters change, so this count stays current.
    const rows = table.getFilteredRowModel().rows;
    const on = countOn(rows, [index]);
    return (
        <TriState
            on={on}
            total={rows.length}
            label={\`\${permissionName(index)}, all roles shown\`}
            onToggle={(grant) => matrix.setCells(changesFor(rows, [index], grant))}
        >
            <span className="pm-action">{ACTIONS[index % ACTIONS.length]}</span>
        </TriState>
    );
}

/** A resource's group header: a box over its shown permissions for every role shown. */
function ResourceHeader({ table, column }: { table: GridTable<Role>; column: GridColumn<Role> }) {
    const matrix = use(MatrixContext)!;
    const indexes = column
        .getLeafColumns()
        .filter((c) => c.getIsVisible())
        .map((c) => indexOf(c.id));
    const rows = table.getFilteredRowModel().rows;
    const resource = RESOURCES[Number(column.id.slice(1))];
    return (
        <TriState
            on={countOn(rows, indexes)}
            total={rows.length * indexes.length}
            label={\`\${resource}, all roles shown\`}
            onToggle={(grant) => matrix.setCells(changesFor(rows, indexes, grant))}
        >
            <span className="pm-resource">{resource}</span>
        </TriState>
    );
}

/** The role's name and a box over its shown permissions. */
function RoleCell({ row }: { row: GridRow<Role> }) {
    const matrix = use(MatrixContext)!;
    const role = row.original;
    let on = 0;
    for (const i of matrix.shown) on += role.perms[i];
    return (
        <TriState
            on={on}
            total={matrix.shown.length}
            label={\`\${role.name}, all permissions shown\`}
            onToggle={(grant) => matrix.setCells(changesFor([row], matrix.shown, grant))}
        >
            <span className="pm-role">{role.name}</span>
        </TriState>
    );
}

const helper = createGridColumnHelper<Role>();
const COLUMNS: GridColumnDef<Role>[] = [
    textColumn<Role>("name", {
        header: "Role",
        size: 250,
        cell: ({ row }) => <RoleCell row={row} />,
    }),
    textColumn<Role>("team", { header: "Team", size: 110 }),
    numberColumn<Role>((r) => grantedCount(r.perms), {
        id: "granted",
        header: "Granted",
        size: 96,
    }),
    ...RESOURCES.map((resource, r) =>
        helper.group({
            id: \`r\${r}\`,
            header: ({ table, column }) => <ResourceHeader table={table} column={column} />,
            meta: { title: resource, headerClassName: "pm-group-head" },
            columns: ACTIONS.map((action, a) => {
                const i = permissionIndex(r, a);
                return booleanColumn<Role>((role) => role.perms[i] === 1, {
                    id: permissionField(i),
                    header: ({ table, column }) => (
                        <PermissionHeader table={table} column={column} />
                    ),
                    size: 74,
                    enableSorting: false,
                    enableResizing: false,
                    enableColumnFilter: false,
                    meta: { editable: true, title: permissionName(i), headerClassName: "pm-head" },
                });
            }),
        }),
    ),
];

const ALL_PERMISSIONS = Array.from({ length: PERMISSION_COUNT }, (_, i) => i);
const PINNING = { start: ["name"], end: [] };
const FEATURES = {
    pagination: false,
    groupingZone: false,
    selectionColumn: false,
    columnReorder: false,
};
const roleId = (r: Role) => r.id;

const getCellClassName = ({ row, field }: GridCellParams<Role>) => {
    if (row.perms === row.saved) return undefined;
    const i = indexOf(field);
    if (i < 0 || row.perms[i] === row.saved[i]) return undefined;
    return row.perms[i] ? "pm-added" : "pm-removed";
};

export default function PermissionsMatrixDemo(): JSX.Element {
    const [roles, setRoles] = useState(makeRoles);
    const [roleQuery, setRoleQuery] = useState("");
    const [permQuery, setPermQuery] = useState("");
    const apiRef = useGridApiRef<Role>();

    // Commits arrive one per cell; they apply in one state update per task.
    const pending = useRef(new Map<string, Map<number, boolean>>());
    const onCellEditCommit = useCallback(({ rowId, columnId, value }: CellEditCommit<Role>) => {
        const queue = pending.current;
        if (queue.size === 0)
            queueMicrotask(() => {
                const batch = new Map(queue);
                queue.clear();
                setRoles((all) =>
                    all.map((role) => {
                        const cells = batch.get(role.id);
                        if (!cells) return role;
                        const perms = new Uint8Array(role.perms);
                        for (const [i, on] of cells) perms[i] = on ? 1 : 0;
                        return { ...role, perms };
                    }),
                );
            });
        let cells = queue.get(rowId);
        if (!cells) queue.set(rowId, (cells = new Map()));
        cells.set(indexOf(columnId), value === true);
    }, []);

    const shown = useMemo(() => {
        const q = permQuery.trim().toLowerCase();
        return q
            ? ALL_PERMISSIONS.filter((i) => permissionName(i).toLowerCase().includes(q))
            : ALL_PERMISSIONS;
    }, [permQuery]);
    const columnVisibility = useMemo<GridState["columnVisibility"]>(() => {
        const visible = new Set(shown);
        return Object.fromEntries(ALL_PERMISSIONS.map((i) => [permissionField(i), visible.has(i)]));
    }, [shown]);
    const [columnFilters, setColumnFilters] = useState<GridState["columnFilters"]>([]);
    const findRole = (text: string) => {
        setRoleQuery(text);
        const others = columnFilters.filter((f) => f.id !== "name");
        const q = text.trim();
        setColumnFilters(
            q ? [...others, { id: "name", value: matchRules(contains("name", q)) }] : others,
        );
    };

    const matrix = useMemo<Matrix>(
        () => ({
            // Through the edit path: validation, onCellEditCommit and one undo step.
            setCells: (changes) => void apiRef.current?.setCellValues(changes),
            shown,
        }),
        [apiRef, shown],
    );

    const changes = useMemo(() => changedCount(roles), [roles]);
    const save = () =>
        setRoles((all) => all.map((r) => (r.perms === r.saved ? r : { ...r, saved: r.perms })));
    const discard = () =>
        setRoles((all) => all.map((r) => (r.perms === r.saved ? r : { ...r, perms: r.saved })));

    return (
        <>
            <ControlBar>
                <TextField
                    size="small"
                    label="Find role"
                    value={roleQuery}
                    onChange={(e) => findRole(e.target.value)}
                />
                <TextField
                    size="small"
                    label="Find permission"
                    value={permQuery}
                    onChange={(e) => setPermQuery(e.target.value)}
                />
                <ValueRow label="Permissions" value={\`\${shown.length} of \${PERMISSION_COUNT}\`} />
                <ValueRow label="Changes" value={nf.format(changes)} />
                <Stack direction="row" useFlexGap sx={{ gap: 1 }}>
                    <Button
                        size="small"
                        variant="outlined"
                        onClick={() => apiRef.current?.undo()}
                        disabled={changes === 0}
                    >
                        Undo
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        onClick={discard}
                        disabled={changes === 0}
                    >
                        Discard
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        onClick={save}
                        disabled={changes === 0}
                    >
                        Save
                    </Button>
                </Stack>
            </ControlBar>
            <MatrixContext value={matrix}>
                <Grid
                    apiRef={apiRef}
                    data={roles}
                    columns={COLUMNS}
                    getRowId={roleId}
                    onCellEditCommit={onCellEditCommit}
                    getCellClassName={getCellClassName}
                    columnFilters={columnFilters}
                    onColumnFiltersChange={(next) => {
                        setColumnFilters(next);
                        if (!next.some((f) => f.id === "name")) setRoleQuery("");
                    }}
                    columnVisibility={columnVisibility}
                    initialColumnPinning={PINNING}
                    features={FEATURES}
                    plainCells
                    height={640}
                    aria-label="Permissions by role"
                />
            </MatrixContext>
        </>
    );
}
`;export{e as default};