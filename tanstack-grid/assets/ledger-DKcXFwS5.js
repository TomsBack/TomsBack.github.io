var e=`import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import RuleIcon from "@mui/icons-material/Rule";
import SearchIcon from "@mui/icons-material/Search";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import {
    Box,
    Button,
    Chip,
    Divider,
    InputAdornment,
    Menu,
    MenuItem,
    Paper,
    Snackbar,
    Stack,
    Tab,
    Tabs,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import { alpha, createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";

import {
    csCZ,
    enUS,
    Grid,
    inSet,
    useGridApiRef,
    type GridGetContextMenuItems,
    type GridState,
    type OnCellEditCommit,
} from "../../../index";
import { nextTask } from "../../data/d3-random";
import { ShortcutHelp, useAppShortcuts, type AppShortcut } from "../../shell/appShortcuts";
import { useDemoLanguage } from "../../shell/demoLanguage";
import { BudgetView } from "./budgetView";
import { ledgerColumns, moneyFormats } from "./ledgerColumns";
import {
    ACCOUNTS,
    categorize,
    computeBalances,
    currencyOf,
    DEFAULT_RULES,
    makeLedger,
    monthKey,
    RATES,
    splitGap,
    splitPart,
    type ImportResult,
    type Rule,
    type Txn,
} from "./ledgerData";
import { ImportDialog, RulesDialog } from "./ledgerDialogs";
import { accountName, LEDGER_TEXT, type Lang } from "./ledgerText";
import "./ledger.css";

type GroupBy = "none" | "month" | "category";
type View = "txns" | "budget";
interface Toast {
    message: string;
    undo?: () => void;
}

const txnId = (t: Txn) => t.id;
const subRows = (t: Txn) => t.splits;
const FEATURES = { toolbar: false, quickFilter: true, selectionColumn: false } as const;
const INITIAL_SORT: GridState["sorting"] = [{ id: "date", desc: true }];
const MONTH_HIDDEN = { month: false };
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Applies \`change\` to one transaction or split part; every other object stays the same. */
const updateTxn = (all: Txn[], id: string, change: (t: Txn) => Txn): Txn[] => {
    const dot = id.indexOf(".");
    const top = dot < 0 ? id : id.slice(0, dot);
    const at = all.findIndex((t) => t.id === top);
    if (at < 0) return all;
    const next = all.slice();
    const txn = all[at];
    next[at] =
        dot < 0
            ? change(txn)
            : { ...txn, splits: txn.splits?.map((s) => (s.id === id ? change(s) : s)) };
    return next;
};

/** New balances; only transactions whose balance moved get new objects. */
const rebalanced = (all: Txn[]): Txn[] => {
    const copies = all.map((t) => ({ ...t }));
    computeBalances(copies);
    return copies.map((c, i) => (c.balance === all[i].balance ? all[i] : c));
};

const useLedgerTheme = () => {
    const outer = useTheme();
    return useMemo(() => {
        const dark = outer.palette.mode === "dark";
        return createTheme(outer, {
            palette: {
                primary: { main: dark ? "#4db6ac" : "#00695c" },
                secondary: { main: dark ? "#ffb74d" : "#ef6c00" },
            },
            shape: { borderRadius: 10 },
        });
    }, [outer]);
};

export default function LedgerDemo(): JSX.Element {
    const theme = useLedgerTheme();
    return (
        <ThemeProvider theme={theme}>
            <LedgerApp />
        </ThemeProvider>
    );
}

function LedgerApp(): JSX.Element {
    const galleryLang = useDemoLanguage();
    const [lang, setLang] = useState<Lang>(galleryLang);
    const t = LEDGER_TEXT[lang];
    const [txns, setTxns] = useState<Txn[]>([]);
    const [today, setToday] = useState(() => new Date(2025, 11, 31));
    const [loading, setLoading] = useState(true);
    const [rules, setRules] = useState<readonly Rule[]>(DEFAULT_RULES);
    const [account, setAccount] = useState("");
    const [filters, setFilters] = useState<GridState["columnFilters"]>([]);
    const [search, setSearch] = useState("");
    const [grouping, setGrouping] = useState<string[]>([]);
    const [sorting, setSorting] = useState<GridState["sorting"]>(INITIAL_SORT);
    const [visibility, setVisibility] = useState<GridState["columnVisibility"]>(MONTH_HIDDEN);
    const [expanded, setExpanded] = useState<GridState["expanded"]>({});
    const [view, setView] = useState<View>("txns");
    const [month, setMonth] = useState("2025-12");
    const [toast, setToast] = useState<Toast | null>(null);
    const [importOpen, setImportOpen] = useState(false);
    const [rulesOpen, setRulesOpen] = useState(false);
    const [exportAnchor, setExportAnchor] = useState<HTMLElement | null>(null);
    const api = useGridApiRef<Txn>();
    const searchRef = useRef<HTMLInputElement>(null);
    const undoRef = useRef<(() => void) | undefined>(undefined);

    useEffect(() => {
        let live = true;
        // One task after the first paint, so the loading state shows instead of a blank page.
        void nextTask().then(() => {
            if (!live) return;
            const started = performance.now();
            const ledger = makeLedger();
            performance.measure("ledger:generate", { start: started });
            setTxns(ledger.txns);
            setToday(ledger.today);
            setMonth(monthKey(ledger.today));
            setLoading(false);
        });
        return () => {
            live = false;
        };
    }, []);

    const byId = useMemo(() => {
        const map = new Map<string, Txn>();
        for (const x of txns) map.set(x.id, x);
        return map;
    }, [txns]);
    const parentRef = useRef(byId);
    useEffect(() => {
        parentRef.current = byId;
    }, [byId]);
    const columns = useMemo(
        () =>
            // oxlint-disable-next-line react/refs -- read when a cell validates, not during render
            ledgerColumns({
                lang,
                parentOf: (x) => (x.parentId ? parentRef.current.get(x.parentId) : undefined),
            }),
        [lang],
    );
    const fmt = useMemo(() => moneyFormats(lang), [lang]);

    const say = useCallback((message: string, undo?: () => void) => {
        undoRef.current = undo;
        setToast({ message, undo });
    }, []);
    /** Replaces the rows and offers the old ones back. */
    const replace = (next: Txn[], message: string) => {
        const before = txns;
        setTxns(next);
        say(message, () => {
            setTxns(before);
            setToast(null);
        });
    };

    const pickAccount = (id: string) => {
        setAccount(id);
        setFilters((all) => {
            const rest = all.filter((f) => f.id !== "account");
            return id ? [...rest, { id: "account", value: inSet([id]) }] : rest;
        });
    };
    const onFiltersChange = (next: GridState["columnFilters"]) => {
        setFilters(next);
        if (!next.some((f) => f.id === "account")) setAccount("");
    };

    const onCommit: OnCellEditCommit<Txn> = ({ rowId, columnId, value }) => {
        setTxns((all) => {
            const next = updateTxn(all, rowId, (x) =>
                columnId === "amount"
                    ? {
                          ...x,
                          amount: value as number,
                          base: round2((value as number) * RATES[x.currency]),
                      }
                    : { ...x, [columnId]: value },
            );
            return next;
        });
    };

    const applyRules = (nextRules: Rule[]) => {
        setRules(nextRules);
        setRulesOpen(false);
        let changed = 0;
        const next = txns.map((x) => {
            if (x.splits?.length) return x;
            const category = categorize(x.payee, nextRules, x.category);
            if (category === x.category) return x;
            changed++;
            return { ...x, category };
        });
        replace(next, \`\${t.recategorized}: \${changed.toLocaleString(t.tag)}\`);
    };

    const importRows = (into: string, result: ImportResult) => {
        const currency = currencyOf(into);
        const stamp = Date.now().toString(36);
        const added: Txn[] = result.rows.map((r, i) => ({
            id: \`i\${stamp}-\${i}\`,
            date: r.date,
            month: monthKey(r.date),
            account: into,
            currency,
            payee: r.payee || "?",
            category: categorize(r.payee, rules),
            amount: r.amount,
            base: round2(r.amount * RATES[currency]),
            balance: undefined,
            reconciled: false,
            recurring: false,
            memo: r.memo,
        }));
        replace(rebalanced([...txns, ...added]), \`\${t.imported}: \${added.length}\`);
        const last = added.reduce((d, x) => (x.date > d ? x.date : d), today);
        setToday(last);
    };

    const splitTxn = (id: string) => {
        const parent = byId.get(id);
        if (!parent || parent.splits?.length) return;
        const half = round2(parent.amount / 2);
        const splits = [
            splitPart(parent, 1, parent.category, half),
            splitPart(parent, 2, parent.category, round2(parent.amount - half)),
        ];
        replace(
            updateTxn(txns, id, (x) => ({ ...x, splits })),
            \`\${t.splitDone}: \${parent.payee}\`,
        );
        setExpanded((e) => (e === true ? e : { ...e, [id]: true }));
    };
    const addPart = (id: string) => {
        const parent = byId.get(id);
        if (!parent?.splits) return;
        const part = splitPart(parent, parent.splits.length + 1, parent.category, 0);
        replace(
            updateTxn(txns, id, (x) => ({ ...x, splits: [...(x.splits ?? []), part] })),
            \`\${t.addPart}: \${parent.payee}\`,
        );
    };
    const unsplit = (id: string) => {
        const parent = byId.get(id);
        if (!parent?.splits) return;
        replace(
            updateTxn(txns, id, (x) => ({ ...x, splits: undefined })),
            \`\${t.splitRemoved}: \${parent.payee}\`,
        );
    };

    const menuItems: GridGetContextMenuItems<Txn> = ({ row }, defaults) => {
        const x = row.original;
        if (row.getIsGrouped()) return defaults;
        const topId = x.parentId ?? x.id;
        const top = byId.get(topId);
        const own = top?.splits?.length
            ? [
                  { id: "ledger-add-part", label: t.addPart, onClick: () => addPart(topId) },
                  { id: "ledger-unsplit", label: t.removeSplit, onClick: () => unsplit(topId) },
              ]
            : [{ id: "ledger-split", label: t.splitTxn, onClick: () => splitTxn(topId) }];
        return [...own, "divider", ...defaults];
    };

    const exportAs = (format: "xlsx" | "csv") => {
        setExportAnchor(null);
        void api.current
            ?.exportRows(format, { fileName: "ledger" })
            .then((n) => say(\`\${t.exported}: \${n.toLocaleString(t.tag)}\`));
    };

    const groupBy: GroupBy = (grouping[0] as GroupBy | undefined) ?? "none";
    const setGroupBy = (next: GroupBy) => {
        setGrouping(next === "none" ? [] : [next]);
        // Newest month first, as the rows are.
        if (next === "month")
            setSorting([
                { id: "month", desc: true },
                { id: "date", desc: true },
            ]);
        // The month column carries the month group's label, so it shows only while grouped by it.
        setVisibility((v) => ({ ...v, month: next === "month" }));
    };
    const cycleGroup = () =>
        setGroupBy(groupBy === "none" ? "month" : groupBy === "month" ? "category" : "none");

    const totals = useMemo(() => {
        let reconciled = 0;
        let open = 0;
        let unbalanced = 0;
        for (const x of txns) {
            if (account && x.account !== account) continue;
            if (x.reconciled) reconciled += x.base;
            else open += x.base;
            if (splitGap(x) !== 0) unbalanced++;
        }
        return { reconciled, open, unbalanced };
    }, [txns, account]);
    const balances = useMemo(() => {
        const out = new Map<string, number>();
        for (const x of txns) {
            if (x.balance === undefined) continue;
            const seen = out.get(\`\${x.account}@\`);
            if (seen === undefined || x.date.getTime() >= seen) {
                out.set(\`\${x.account}@\`, x.date.getTime());
                out.set(x.account, x.balance);
            }
        }
        return out;
    }, [txns]);

    const shortcuts: AppShortcut[] = [
        { keys: "/", action: t.search, run: () => searchRef.current?.focus() },
        { keys: "Alt+I", action: t.importCsv, run: () => setImportOpen(true) },
        { keys: "Alt+R", action: t.rules, run: () => setRulesOpen(true) },
        { keys: "Alt+G", action: t.groupBy, run: cycleGroup },
        {
            keys: "Alt+B",
            action: \`\${t.transactions} / \${t.budget}\`,
            run: () => setView((v) => (v === "txns" ? "budget" : "txns")),
        },
        { keys: "Alt+E", action: \`\${t.export} \${t.excel}\`, run: () => exportAs("xlsx") },
        {
            keys: "Alt+L",
            action: t.language,
            run: () => setLang((l) => (l === "en" ? "cs" : "en")),
        },
        { keys: "Alt+Z", action: t.undo, run: () => undoRef.current?.() },
        { keys: "Space", action: t.reconciled },
        { keys: "Enter", action: t.split },
        { keys: "Shift+F10", action: \`\${t.splitTxn}, \${t.addPart}\` },
        { keys: "Ctrl+Z", action: \`\${t.undo}: \${t.amount}, \${t.category}\` },
    ];
    useAppShortcuts(shortcuts);

    return (
        <Paper
            variant="outlined"
            sx={{ p: 2, bgcolor: "background.default" }}
            className="ledger-app"
        >
            <Stack direction="row" useFlexGap sx={{ alignItems: "center", gap: 1.5, mb: 1.5 }}>
                <AccountBalanceWalletIcon color="primary" />
                <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                    {t.app}
                </Typography>
                <Tabs
                    value={view}
                    onChange={(_, v: View) => setView(v)}
                    sx={{ ml: 2, minHeight: 36, "& .MuiTab-root": { minHeight: 36 } }}
                >
                    <Tab value="txns" label={t.transactions} />
                    <Tab value="budget" label={t.budget} />
                </Tabs>
                <Box sx={{ flex: 1 }} />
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
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a row of chips, not a form
                role="group"
                aria-label={t.account}
                sx={{ gap: 1, flexWrap: "wrap", mb: 1.5 }}
            >
                <Chip
                    size="small"
                    label={t.all}
                    color={account === "" ? "primary" : "default"}
                    variant={account === "" ? "filled" : "outlined"}
                    onClick={() => pickAccount("")}
                    aria-pressed={account === ""}
                />
                {ACCOUNTS.map((a) => {
                    const on = account === a.id;
                    const balance = balances.get(a.id);
                    return (
                        <Chip
                            key={a.id}
                            size="small"
                            color={on ? "primary" : "default"}
                            variant={on ? "filled" : "outlined"}
                            onClick={() => pickAccount(on ? "" : a.id)}
                            aria-pressed={on}
                            label={
                                <span>
                                    {accountName(lang, a.id)}
                                    {balance !== undefined && (
                                        <span className="ledger-chip-balance">
                                            {fmt[a.currency](balance)}
                                        </span>
                                    )}
                                </span>
                            }
                        />
                    );
                })}
            </Stack>
            {view === "budget" ? (
                <BudgetView
                    txns={txns}
                    month={month}
                    lang={lang}
                    lastMonth={monthKey(today)}
                    onMonth={setMonth}
                />
            ) : (
                <>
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
                            sx={{ width: 260 }}
                        />
                        <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ ml: 1 }}
                            id="ledger-group-label"
                        >
                            {t.groupBy}
                        </Typography>
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={groupBy}
                            aria-labelledby="ledger-group-label"
                            onChange={(_, v: GroupBy | null) => v && setGroupBy(v)}
                        >
                            <ToggleButton value="none">{t.none}</ToggleButton>
                            <ToggleButton value="month">{t.month}</ToggleButton>
                            <ToggleButton value="category">{t.category}</ToggleButton>
                        </ToggleButtonGroup>
                        <Box sx={{ flex: 1 }} />
                        <Button startIcon={<UploadFileIcon />} onClick={() => setImportOpen(true)}>
                            {t.importCsv}
                        </Button>
                        <Button startIcon={<RuleIcon />} onClick={() => setRulesOpen(true)}>
                            {t.rules}
                        </Button>
                        <Button
                            startIcon={<FileDownloadIcon />}
                            onClick={(e) => setExportAnchor(e.currentTarget)}
                            disabled={loading}
                        >
                            {t.export}
                        </Button>
                        <Menu
                            anchorEl={exportAnchor}
                            open={!!exportAnchor}
                            onClose={() => setExportAnchor(null)}
                        >
                            <MenuItem onClick={() => exportAs("xlsx")}>{t.excel}</MenuItem>
                            <MenuItem onClick={() => exportAs("csv")}>{t.csv}</MenuItem>
                        </Menu>
                    </Stack>
                    <Grid
                        data={txns}
                        columns={columns}
                        getRowId={txnId}
                        getSubRows={subRows}
                        apiRef={api}
                        loading={loading}
                        locale={lang === "cs" ? csCZ : enUS}
                        features={FEATURES}
                        globalFilter={search}
                        onGlobalFilterChange={setSearch}
                        columnFilters={filters}
                        onColumnFiltersChange={onFiltersChange}
                        grouping={grouping}
                        onGroupingChange={setGrouping}
                        expanded={expanded}
                        onExpandedChange={setExpanded}
                        sorting={sorting}
                        onSortingChange={setSorting}
                        columnVisibility={visibility}
                        onColumnVisibilityChange={setVisibility}
                        initialPageSize={100}
                        rowsPerPageOptions={[50, 100, 500]}
                        onCellEditCommit={onCommit}
                        getContextMenuItems={menuItems}
                        rowClassName={(row) =>
                            row.original.parentId && !row.getIsGrouped() ? "ledger-part-row" : ""
                        }
                        aria-label={t.transactions}
                        height={540}
                    />
                    <Stack
                        direction="row"
                        useFlexGap
                        sx={{
                            gap: 3,
                            mt: 1,
                            px: 1.5,
                            py: 0.75,
                            border: 1,
                            borderColor: "divider",
                            borderRadius: 1,
                            flexWrap: "wrap",
                            minHeight: 36,
                        }}
                    >
                        <Stat label={t.reconciledTotal} value={fmt.CZK(totals.reconciled)} />
                        <Stat label={t.unreconciledTotal} value={fmt.CZK(totals.open)} />
                        <Divider orientation="vertical" flexItem />
                        <Stat
                            label={t.unbalanced}
                            value={totals.unbalanced.toLocaleString(t.tag)}
                            warn={totals.unbalanced > 0}
                        />
                    </Stack>
                </>
            )}
            <ImportDialog
                open={importOpen}
                lang={lang}
                onClose={() => setImportOpen(false)}
                onImport={importRows}
            />
            <RulesDialog
                open={rulesOpen}
                lang={lang}
                rules={rules}
                onClose={() => setRulesOpen(false)}
                onSave={applyRules}
            />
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

function Stat({
    label,
    value,
    warn,
}: {
    label: string;
    value: string;
    warn?: boolean;
}): JSX.Element {
    return (
        <Stack direction="row" useFlexGap sx={{ alignItems: "baseline", gap: 1 }}>
            <Typography variant="body2" color="text.secondary" component="span">
                {label}
            </Typography>
            <Typography
                variant="body2"
                component="output"
                aria-label={label}
                sx={(theme) => ({
                    fontWeight: 600,
                    fontVariantNumeric: "tabular-nums",
                    color: warn ? theme.palette.warning.main : undefined,
                    bgcolor: warn ? alpha(theme.palette.warning.main, 0.12) : undefined,
                    px: warn ? 0.75 : 0,
                    borderRadius: 1,
                })}
            >
                {value}
            </Typography>
        </Stack>
    );
}
`;export{e as default};