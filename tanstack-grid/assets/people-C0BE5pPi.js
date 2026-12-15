var e=`import CloseIcon from "@mui/icons-material/Close";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import GroupsIcon from "@mui/icons-material/Groups";
import SearchIcon from "@mui/icons-material/Search";
import UnfoldLessIcon from "@mui/icons-material/UnfoldLess";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControlLabel,
    IconButton,
    InputAdornment,
    Link,
    MenuItem,
    Paper,
    Snackbar,
    Stack,
    Switch,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from "react";

import {
    csCZ,
    enUS,
    Grid,
    greaterThanOrEqual,
    gridExpandedSortedRowIds,
    inSet,
    lessThan,
    matchRules,
    useGridApiRef,
    type GridRowDropParams,
    type GridState,
    type OnCellEditCommit,
} from "../../../index";
import { nextTask } from "../../data/d3-random";
import { ShortcutHelp, useAppShortcuts, type AppShortcut } from "../../shell/appShortcuts";
import { useDemoLanguage } from "../../shell/demoLanguage";
import { canMove, EDITABLE_FIELDS, peopleColumns, PersonBadge } from "./peopleColumns";
import {
    buildOrg,
    DEPARTMENTS,
    isUnder,
    LOCATIONS,
    makeEmployees,
    type Employee,
    type OrgRow,
} from "./peopleData";
import { PEOPLE_TEXT, word, type Lang, type PeopleText, type Role } from "./peopleText";
import "./people.css";

type View = "org" | "dept";
type Since = "any" | "year" | "three" | "five";
interface Toast {
    message: string;
    undo?: () => void;
}
interface PendingMove {
    ids: string[];
    names: string[];
    targetId: string;
    targetName: string;
}

const rowId = (p: OrgRow) => p.id;
const reportsOf = (p: OrgRow) => p.reports;
const NOW = new Date(2026, 0, 1);
const daysAgo = (days: number) => new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - days);
const SINCE_RULES: Record<Since, GridState["columnFilters"][number] | null> = {
    any: null,
    year: { id: "startDate", value: matchRules(greaterThanOrEqual("startDate", daysAgo(365))) },
    three: {
        id: "startDate",
        value: matchRules(greaterThanOrEqual("startDate", daysAgo(3 * 365))),
    },
    five: { id: "startDate", value: matchRules(lessThan("startDate", daysAgo(5 * 365))) },
};
const ORG_FEATURES = {
    toolbar: false,
    quickFilter: true,
    selectionColumn: false,
    pagination: false,
} as const;
const DEPT_FEATURES = {
    toolbar: false,
    quickFilter: true,
    selectionColumn: false,
    pagination: false,
} as const;
const PINNING = { start: ["name"], end: [] };
const PICKED = new Set(["department", "location", "startDate"]);
const SAVE_MS = 350;

const usePeopleTheme = () => {
    const outer = useTheme();
    return useMemo(() => {
        const dark = outer.palette.mode === "dark";
        return createTheme(outer, {
            palette: {
                primary: { main: dark ? "#b39ddb" : "#5e35b1" },
                secondary: { main: dark ? "#80cbc4" : "#00897b" },
            },
            shape: { borderRadius: 12 },
        });
    }, [outer]);
};

export default function PeopleDemo(): JSX.Element {
    const theme = usePeopleTheme();
    return (
        <ThemeProvider theme={theme}>
            <PeopleApp />
        </ThemeProvider>
    );
}

function PeopleApp(): JSX.Element {
    const [lang, setLang] = useState<Lang>(useDemoLanguage());
    const t = PEOPLE_TEXT[lang];
    const [people, setPeople] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(true);
    const [role, setRole] = useState<Role>("hr");
    const [offline, setOffline] = useState(false);
    const [view, setView] = useState<View>("org");
    const [search, setSearch] = useState("");
    const [department, setDepartment] = useState("");
    const [location, setLocation] = useState("");
    const [since, setSince] = useState<Since>("any");
    const [expanded, setExpanded] = useState<GridState["expanded"]>({});
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({});
    const [pending, setPending] = useState<PendingMove | null>(null);
    const [otherFilters, setOtherFilters] = useState<GridState["columnFilters"]>([]);
    const [userVisibility, setUserVisibility] = useState<GridState["columnVisibility"]>({});
    const [toast, setToast] = useState<Toast | null>(null);
    const api = useGridApiRef<OrgRow>();
    const searchRef = useRef<HTMLInputElement>(null);
    const previousOrg = useRef<Map<string, OrgRow> | undefined>(undefined);
    const undoRef = useRef<(() => void) | undefined>(undefined);
    const offlineRef = useRef(offline);
    useEffect(() => {
        offlineRef.current = offline;
    }, [offline]);

    useEffect(() => {
        let live = true;
        void nextTask().then(() => {
            if (!live) return;
            const started = performance.now();
            const all = makeEmployees();
            performance.measure("people:generate", { start: started });
            setPeople(all);
            // The CEO and the VPs start open: the top of the chart.
            const open: Record<string, boolean> = { [all[0].id]: true };
            for (const p of all) if (p.level === "VP") open[p.id] = true;
            setExpanded(open);
            setLoading(false);
        });
        return () => {
            live = false;
        };
    }, []);

    const org = useMemo(() => {
        // The last tree, so unchanged people keep their row objects.
        /* oxlint-disable react/refs */
        const built = buildOrg(people, previousOrg.current);
        previousOrg.current = built.byId;
        /* oxlint-enable react/refs */
        return built;
    }, [people]);
    const flat = useMemo(() => people.map((p) => org.byId.get(p.id)!), [people, org]);

    const columns = useMemo(
        () =>
            peopleColumns(lang, role, {
                name: (v) => (String(v ?? "").trim() ? undefined : PEOPLE_TEXT[lang].needName),
                email: (v) =>
                    /^\\S+@\\S+\\.\\S+$/.test(String(v ?? ""))
                        ? undefined
                        : PEOPLE_TEXT[lang].needEmail,
                salary: (v) =>
                    typeof v === "number" && v >= 20_000 && v <= 400_000
                        ? undefined
                        : PEOPLE_TEXT[lang].needPay,
            }),
        [lang, role],
    );
    const visibility = useMemo(
        () => ({
            ...userVisibility,
            salary: role !== "employee",
            orgPay: role !== "employee" && view === "org",
            headcount: view === "org",
            managerName: view === "dept",
        }),
        [role, view, userVisibility],
    );
    const onFiltersChange = (next: GridState["columnFilters"]) => {
        const has = (id: string) => next.some((f) => f.id === id);
        if (!has("department")) setDepartment("");
        if (!has("location")) setLocation("");
        if (!has("startDate")) setSince("any");
        setOtherFilters(next.filter((f) => !PICKED.has(f.id)));
    };
    const filters = useMemo(() => {
        const out: GridState["columnFilters"] = [...otherFilters];
        if (department) out.push({ id: "department", value: inSet([department]) });
        if (location) out.push({ id: "location", value: inSet([location]) });
        const rule = SINCE_RULES[since];
        if (rule) out.push(rule);
        return out;
    }, [department, location, since, otherFilters]);

    const say = (message: string, undo?: () => void) => {
        undoRef.current = undo;
        setToast({ message, undo });
    };

    const onCommit: OnCellEditCommit<OrgRow> = async ({ rowId: id, columnId, value }) => {
        await new Promise((r) => setTimeout(r, SAVE_MS));
        if (offlineRef.current) throw new Error(PEOPLE_TEXT[lang].saveFailed);
        setPeople((all) => all.map((p) => (p.id === id ? { ...p, [columnId]: value } : p)));
    };

    const onRowDrop = ({ rowIds, targetId, position }: GridRowDropParams<OrgRow>) => {
        if (position !== "inside") return;
        const target = org.byId.get(targetId);
        if (!target) return;
        setPending({
            ids: rowIds,
            names: rowIds.map((id) => org.byId.get(id)?.name ?? id),
            targetId,
            targetName: target.name,
        });
    };
    const confirmMove = () => {
        if (!pending) return;
        const before = people;
        const ids = new Set(pending.ids);
        setPeople(before.map((p) => (ids.has(p.id) ? { ...p, managerId: pending.targetId } : p)));
        setExpanded((e) => (e === true ? e : { ...e, [pending.targetId]: true }));
        say(\`\${t.moved}: \${pending.names.join(", ")} → \${pending.targetName}\`, () => {
            setPeople(before);
            setToast(null);
        });
        setPending(null);
    };

    const exportTree = () => {
        void api.current
            ?.exportRows("xlsx", {
                fileName: "people",
                getRowsToExport: view === "org" ? gridExpandedSortedRowIds : undefined,
            })
            .then((n) => say(\`\${t.exported}: \${n.toLocaleString(t.tag)}\`));
    };

    const selected = selectedId ? org.byId.get(selectedId) : undefined;
    const openProfile = (id: string) => {
        setSelectedId(id);
        setRowSelection({ [id]: true });
        // Open every manager above, so the row is on screen.
        setExpanded((e) => {
            if (e === true) return e;
            const next = { ...e };
            for (let at = org.byId.get(id)?.managerId; at; at = org.byId.get(at)?.managerId)
                next[at] = true;
            return next;
        });
    };

    const shortcuts: AppShortcut[] = [
        { keys: "/", action: t.search, run: () => searchRef.current?.focus() },
        { keys: "Alt+E", action: t.expandAll, run: () => setExpanded(true) },
        { keys: "Alt+C", action: t.collapseAll, run: () => setExpanded({}) },
        {
            keys: "Alt+O",
            action: \`\${t.orgChart} / \${t.byDepartment}\`,
            run: () => setView((v) => (v === "org" ? "dept" : "org")),
        },
        { keys: "Alt+X", action: t.export, run: exportTree },
        {
            keys: "Alt+L",
            action: t.language,
            run: () => setLang((l) => (l === "en" ? "cs" : "en")),
        },
        { keys: "Alt+Z", action: t.undo, run: () => undoRef.current?.() },
        { keys: "Escape", action: t.close, run: () => setSelectedId(null) },
        { keys: "→ / ←", action: t.openClose },
        { keys: "F2", action: t.editCell },
        { keys: "Ctrl+Z", action: t.undo },
    ];
    useAppShortcuts(shortcuts);

    const editable = EDITABLE_FIELDS[role].map((k) => t[k]).join(", ") || t.nothing;

    return (
        <Paper variant="outlined" sx={{ p: 2, bgcolor: "background.default" }}>
            <Stack
                direction="row"
                useFlexGap
                sx={{ alignItems: "center", gap: 1.5, mb: 1.5, flexWrap: "wrap" }}
            >
                <GroupsIcon color="primary" />
                <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                    {t.app}
                </Typography>
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={view}
                    onChange={(_, v: View | null) => v && setView(v)}
                    sx={{ ml: 2 }}
                >
                    <ToggleButton value="org">{t.orgChart}</ToggleButton>
                    <ToggleButton value="dept">{t.byDepartment}</ToggleButton>
                </ToggleButtonGroup>
                <Box sx={{ flex: 1 }} />
                <TextField
                    select
                    size="small"
                    label={t.role}
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    sx={{ width: 160 }}
                >
                    <MenuItem value="employee">{t.employee}</MenuItem>
                    <MenuItem value="manager">{t.manager}</MenuItem>
                    <MenuItem value="hr">{t.hr}</MenuItem>
                </TextField>
                <FormControlLabel
                    control={<Switch checked={offline} onChange={(_, on) => setOffline(on)} />}
                    label={t.offline}
                />
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={lang}
                    aria-label={t.language}
                    onChange={(_, v: Lang | null) => v && setLang(v)}
                >
                    <ToggleButton value="en">EN</ToggleButton>
                    <ToggleButton value="cs">CS</ToggleButton>
                </ToggleButtonGroup>
                <ShortcutHelp shortcuts={shortcuts} />
            </Stack>
            <Stack
                direction="row"
                useFlexGap
                sx={{ alignItems: "center", gap: 1, mb: 1, flexWrap: "wrap" }}
            >
                <TextField
                    size="small"
                    placeholder={t.search}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    inputRef={searchRef}
                    slotProps={{
                        htmlInput: { "aria-label": t.search },
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        },
                    }}
                    sx={{ width: 190 }}
                />
                <Picker
                    label={t.department}
                    value={department}
                    onChange={setDepartment}
                    all={t.all}
                >
                    {DEPARTMENTS.map((d) => [d, word(lang, d)])}
                </Picker>
                <Picker label={t.location} value={location} onChange={setLocation} all={t.all}>
                    {LOCATIONS.map((l) => [l, word(lang, l)])}
                </Picker>
                <Picker
                    label={t.started}
                    value={since}
                    onChange={(v) => setSince((v || "any") as Since)}
                >
                    {[
                        ["any", t.anyTime],
                        ["year", t.lastYear],
                        ["three", t.last3],
                        ["five", t.over5],
                    ]}
                </Picker>
                <Box sx={{ flex: 1 }} />
                <Tooltip title={t.expandAll}>
                    <IconButton
                        aria-label={t.expandAll}
                        onClick={() => setExpanded(true)}
                        disabled={view !== "org"}
                    >
                        <UnfoldMoreIcon />
                    </IconButton>
                </Tooltip>
                <Tooltip title={t.collapseAll}>
                    <IconButton
                        aria-label={t.collapseAll}
                        onClick={() => setExpanded({})}
                        disabled={view !== "org"}
                    >
                        <UnfoldLessIcon />
                    </IconButton>
                </Tooltip>
                <Button startIcon={<FileDownloadIcon />} onClick={exportTree} disabled={loading}>
                    {t.export}
                </Button>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }} aria-live="polite">
                {t.canEdit}: {editable}
            </Typography>
            <Stack direction="row" useFlexGap sx={{ gap: 1.5, alignItems: "stretch" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Grid
                        key={view}
                        data={view === "org" ? org.roots : flat}
                        columns={columns}
                        getRowId={rowId}
                        getSubRows={view === "org" ? reportsOf : undefined}
                        apiRef={api}
                        loading={loading}
                        locale={lang === "cs" ? csCZ : enUS}
                        features={view === "org" ? ORG_FEATURES : DEPT_FEATURES}
                        globalFilter={search}
                        onGlobalFilterChange={setSearch}
                        columnFilters={filters}
                        onColumnFiltersChange={onFiltersChange}
                        columnVisibility={visibility}
                        onColumnVisibilityChange={setUserVisibility}
                        expanded={view === "org" ? expanded : undefined}
                        onExpandedChange={view === "org" ? setExpanded : undefined}
                        initialGrouping={view === "dept" ? ["department", "team"] : undefined}
                        initialColumnPinning={PINNING}
                        rowSelection={rowSelection}
                        onRowSelectionChange={setRowSelection}
                        selection={{ multiple: role !== "employee" }}
                        onRowClick={({ rowNode, row }) =>
                            !rowNode.getIsGrouped() && setSelectedId(row.id)
                        }
                        onCellEditCommit={onCommit}
                        onRowDrop={view === "org" && role !== "employee" ? onRowDrop : undefined}
                        isValidRowDropTarget={(dragged, target) =>
                            dragged.every(
                                (d) =>
                                    canMove(role, d.original) &&
                                    !isUnder(org.byId, target.original.id, d.original.id) &&
                                    d.original.managerId !== target.original.id,
                            )
                        }
                        aria-label={t.app}
                        height={560}
                    />
                </Box>
                {selected && (
                    <Profile
                        person={selected}
                        t={t}
                        lang={lang}
                        showPay={role !== "employee"}
                        onClose={() => setSelectedId(null)}
                        onOpen={openProfile}
                    />
                )}
            </Stack>
            <Dialog
                open={!!pending}
                onClose={() => setPending(null)}
                aria-labelledby="people-move-title"
            >
                <DialogTitle id="people-move-title">{t.moveTitle}</DialogTitle>
                <DialogContent>
                    <Stack useFlexGap sx={{ gap: 1 }}>
                        <Row label={t.person} value={pending?.names.join(", ") ?? ""} />
                        <Row label={t.moveTo} value={pending?.targetName ?? ""} />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPending(null)}>{t.cancel}</Button>
                    <Button variant="contained" onClick={confirmMove}>
                        {t.move}
                    </Button>
                </DialogActions>
            </Dialog>
            <Snackbar
                open={!!toast}
                autoHideDuration={6000}
                onClose={(_, reason) => reason !== "clickaway" && setToast(null)}
                message={toast?.message}
                action={
                    toast?.undo && (
                        <Button color="secondary" size="small" onClick={toast.undo}>
                            {t.undo}
                        </Button>
                    )
                }
            />
        </Paper>
    );
}

function Picker({
    label,
    value,
    onChange,
    all,
    children,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    all?: string;
    children: string[][];
}): JSX.Element {
    return (
        <TextField
            select
            size="small"
            label={label}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            sx={{ width: 140 }}
            slotProps={{ select: { displayEmpty: !!all }, inputLabel: { shrink: true } }}
        >
            {all !== undefined && <MenuItem value="">{all}</MenuItem>}
            {children.map(([v, text]) => (
                <MenuItem key={v} value={v}>
                    {text}
                </MenuItem>
            ))}
        </TextField>
    );
}

function Row({ label, value }: { label: string; value: ReactNode }): JSX.Element {
    return (
        <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: "baseline" }}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 120, flexShrink: 0 }}>
                {label}
            </Typography>
            <Typography
                variant="body2"
                component="div"
                sx={{ minWidth: 0, overflowWrap: "anywhere" }}
            >
                {value}
            </Typography>
        </Stack>
    );
}

function Profile({
    person,
    t,
    lang,
    showPay,
    onClose,
    onOpen,
}: {
    person: OrgRow;
    t: PeopleText;
    lang: Lang;
    showPay: boolean;
    onClose: () => void;
    onOpen: (id: string) => void;
}): JSX.Element {
    const date = new Intl.DateTimeFormat(t.tag, { dateStyle: "medium" });
    const eur = new Intl.NumberFormat(t.tag, {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
    });
    const years = Math.max(0, (NOW.getTime() - person.startDate.getTime()) / (365.25 * 864e5));
    const presence: Record<string, string> = {
        online: t.online,
        away: t.away,
        busy: t.busy,
        offline: t.offlineStatus,
    };
    return (
        <Paper
            variant="outlined"
            component="aside"
            aria-label={t.profile}
            sx={{
                width: 320,
                flexShrink: 0,
                p: 2,
                display: "grid",
                gap: 1.25,
                alignContent: "start",
                height: 560,
                overflow: "auto",
            }}
        >
            <Stack direction="row" useFlexGap sx={{ gap: 1.5, alignItems: "center" }}>
                <PersonBadge
                    name={person.name}
                    presence={person.presence}
                    label={presence[person.presence]}
                    size="large"
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
                        {person.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        {person.title}
                    </Typography>
                </Box>
                <IconButton size="small" aria-label={t.close} onClick={onClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Stack>
            <Divider />
            <Row label={t.department} value={word(lang, person.department)} />
            <Row label={t.team} value={person.team} />
            <Row label={t.location} value={word(lang, person.location)} />
            <Row
                label={t.email}
                value={<Link href={\`mailto:\${person.email}\`}>{person.email}</Link>}
            />
            <Row label={t.phone} value={person.phone} />
            <Row label={t.startDate} value={date.format(person.startDate)} />
            <Row
                label={t.tenure}
                value={\`\${years.toLocaleString(t.tag, { maximumFractionDigits: 1 })} \${t.years}\`}
            />
            <Divider />
            <Row
                label={t.reportsTo}
                value={
                    person.managerId ? (
                        <Link
                            component="button"
                            variant="body2"
                            onClick={() => onOpen(person.managerId!)}
                        >
                            {person.managerName}
                        </Link>
                    ) : (
                        "—"
                    )
                }
            />
            <Row label={t.reports} value={(person.reports?.length ?? 0).toLocaleString(t.tag)} />
            <Row label={t.headcount} value={person.headcount.toLocaleString(t.tag)} />
            {showPay && (
                <>
                    <Row label={t.salary} value={eur.format(person.salary)} />
                    <Row label={t.orgPay} value={eur.format(person.orgPay)} />
                </>
            )}
        </Paper>
    );
}
`;export{e as default};