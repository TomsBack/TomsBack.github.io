var e=`import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    MenuItem,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from "@mui/material";
import { useMemo, useState, type ChangeEvent, type JSX } from "react";
import {
    ACCOUNTS,
    CATEGORIES,
    guessMapping,
    parseCsv,
    readStatement,
    SAMPLE_STATEMENT,
    type Category,
    type ImportField,
    type ImportResult,
    type Rule,
} from "./ledgerData";
import { accountName, categoryName, LEDGER_TEXT, type Lang } from "./ledgerText";

const FIELDS: readonly ImportField[] = ["date", "payee", "amount", "memo", "skip"];

/** Paste or pick a CSV statement, map its columns, preview and import. */
export function ImportDialog({
    open,
    lang,
    onClose,
    onImport,
}: {
    open: boolean;
    lang: Lang;
    onClose: () => void;
    onImport: (account: string, result: ImportResult) => void;
}): JSX.Element {
    const t = LEDGER_TEXT[lang];
    const [text, setText] = useState("");
    const [account, setAccount] = useState(ACCOUNTS[0].id);
    const [override, setOverride] = useState<ImportField[] | null>(null);
    const rows = useMemo(() => (text.trim() ? parseCsv(text) : []), [text]);
    const header = useMemo(() => rows[0] ?? [], [rows]);
    const mapping = useMemo(
        () => override ?? guessMapping(header, rows[1] ?? []),
        [override, header, rows],
    );
    const ready = mapping.includes("date") && mapping.includes("amount");
    const result = useMemo(
        () => (ready && rows.length > 1 ? readStatement(rows, mapping) : null),
        [ready, rows, mapping],
    );
    const fieldName: Record<ImportField, string> = {
        date: t.date,
        payee: t.payee,
        amount: t.amount,
        memo: t.memo,
        skip: t.skip,
    };
    const load = (next: string) => {
        setText(next);
        setOverride(null);
    };
    const onFile = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) void file.text().then(load);
        e.target.value = "";
    };
    const close = () => {
        load("");
        onClose();
    };
    const money = new Intl.NumberFormat(t.tag, { minimumFractionDigits: 2 });
    const day = new Intl.DateTimeFormat(t.tag);

    return (
        <Dialog
            open={open}
            onClose={close}
            maxWidth="md"
            fullWidth
            aria-labelledby="ledger-import-title"
        >
            <DialogTitle id="ledger-import-title">{t.importCsv}</DialogTitle>
            <DialogContent dividers>
                <Stack useFlexGap sx={{ gap: 2 }}>
                    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
                        <Button component="label" variant="outlined" startIcon={<UploadFileIcon />}>
                            {t.chooseFile}
                            <input
                                hidden
                                type="file"
                                accept=".csv,text/csv,text/plain"
                                onChange={onFile}
                            />
                        </Button>
                        <Button onClick={() => load(SAMPLE_STATEMENT)}>{t.sample}</Button>
                        <TextField
                            select
                            size="small"
                            label={t.toAccount}
                            value={account}
                            onChange={(e) => setAccount(e.target.value)}
                            sx={{ minWidth: 200, ml: "auto" }}
                        >
                            {ACCOUNTS.map((a) => (
                                <MenuItem key={a.id} value={a.id}>
                                    {accountName(lang, a.id)} ({a.currency})
                                </MenuItem>
                            ))}
                        </TextField>
                    </Stack>
                    <TextField
                        label={t.pasteCsv}
                        multiline
                        minRows={4}
                        maxRows={8}
                        value={text}
                        onChange={(e) => load(e.target.value)}
                        slotProps={{
                            htmlInput: { spellCheck: false, style: { fontFamily: "monospace" } },
                        }}
                    />
                    {header.length > 0 && (
                        <>
                            <Typography variant="subtitle2">{t.mapping}</Typography>
                            <Stack direction="row" useFlexGap sx={{ gap: 1.5, flexWrap: "wrap" }}>
                                {header.map((h, i) => (
                                    <TextField
                                        key={\`\${i}-\${h}\`}
                                        select
                                        size="small"
                                        label={h || \`#\${i + 1}\`}
                                        value={mapping[i] ?? "skip"}
                                        onChange={(e) => {
                                            const next = mapping.slice();
                                            next[i] = e.target.value as ImportField;
                                            setOverride(next);
                                        }}
                                        sx={{ minWidth: 140 }}
                                    >
                                        {FIELDS.map((f) => (
                                            <MenuItem key={f} value={f}>
                                                {fieldName[f]}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                ))}
                            </Stack>
                        </>
                    )}
                    {header.length > 0 && !ready && (
                        <Alert severity="warning">{t.needDateAmount}</Alert>
                    )}
                    {result && result.rows.length === 0 && (
                        <Alert severity="error">{t.noRows}</Alert>
                    )}
                    {result && result.skipped.length > 0 && (
                        <Alert severity="warning">
                            {t.unreadable}: {result.skipped.join(", ")}
                        </Alert>
                    )}
                    {result && result.rows.length > 0 && (
                        <>
                            <Typography variant="subtitle2">
                                {t.preview}: {result.rows.length}
                            </Typography>
                            <Table size="small" aria-label={t.preview}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>{t.date}</TableCell>
                                        <TableCell>{t.payee}</TableCell>
                                        <TableCell align="right">{t.amount}</TableCell>
                                        <TableCell>{t.memo}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {result.rows.slice(0, 5).map((r, i) => (
                                        <TableRow key={i}>
                                            <TableCell>{day.format(r.date)}</TableCell>
                                            <TableCell>{r.payee}</TableCell>
                                            <TableCell align="right">
                                                {money.format(r.amount)}
                                            </TableCell>
                                            <TableCell>{r.memo}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={close}>{t.cancel}</Button>
                <Button
                    variant="contained"
                    disabled={!result || result.rows.length === 0}
                    onClick={() => {
                        if (result) onImport(account, result);
                        close();
                    }}
                >
                    {t.importN} {result?.rows.length ? result.rows.length : ""}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

let ruleSeq = 100;

/** Edits the auto-rules: payee text to category, first match wins. */
export function RulesDialog({
    open,
    lang,
    rules,
    onClose,
    onSave,
}: {
    open: boolean;
    lang: Lang;
    rules: readonly Rule[];
    onClose: () => void;
    onSave: (rules: Rule[]) => void;
}): JSX.Element {
    const t = LEDGER_TEXT[lang];
    const [draft, setDraft] = useState<Rule[]>(() => rules.slice());
    const [openedWith, setOpenedWith] = useState(rules);
    if (openedWith !== rules) {
        setOpenedWith(rules);
        setDraft(rules.slice());
    }
    const change = (i: number, patch: Partial<Rule>) =>
        setDraft((all) => all.map((r, k) => (k === i ? { ...r, ...patch } : r)));
    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            aria-labelledby="ledger-rules-title"
        >
            <DialogTitle id="ledger-rules-title">{t.rules}</DialogTitle>
            <DialogContent dividers sx={{ maxHeight: 420 }}>
                <Stack useFlexGap sx={{ gap: 1 }}>
                    {draft.map((rule, i) => (
                        <Stack
                            key={rule.id}
                            direction="row"
                            useFlexGap
                            sx={{ gap: 1, alignItems: "center" }}
                        >
                            <TextField
                                size="small"
                                label={t.contains}
                                value={rule.contains}
                                onChange={(e) => change(i, { contains: e.target.value })}
                                sx={{ flex: 1 }}
                            />
                            <TextField
                                select
                                size="small"
                                label={t.category}
                                value={rule.category}
                                onChange={(e) =>
                                    change(i, { category: e.target.value as Category })
                                }
                                sx={{ width: 170 }}
                            >
                                {CATEGORIES.map((c) => (
                                    <MenuItem key={c} value={c}>
                                        {categoryName(lang, c)}
                                    </MenuItem>
                                ))}
                            </TextField>
                            <IconButton
                                aria-label={\`\${t.deleteRule} \${rule.contains}\`}
                                onClick={() => setDraft((all) => all.filter((_, k) => k !== i))}
                            >
                                <DeleteIcon />
                            </IconButton>
                        </Stack>
                    ))}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button
                    startIcon={<AddIcon />}
                    onClick={() =>
                        setDraft((all) => [
                            { id: \`r\${++ruleSeq}\`, contains: "", category: "Food" },
                            ...all,
                        ])
                    }
                    sx={{ mr: "auto" }}
                >
                    {t.addRule}
                </Button>
                <Button onClick={onClose}>{t.cancel}</Button>
                <Button
                    variant="contained"
                    onClick={() => onSave(draft.filter((r) => r.contains.trim()))}
                >
                    {t.saveApply}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
`;export{e as default};