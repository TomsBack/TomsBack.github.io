var e=`import { Alert, Button, Stack, TextField } from "@mui/material";
import { useCallback, useState, type JSX } from "react";

import Grid, {
    bigintColumn,
    dateColumn,
    importFile,
    longTextColumn,
    multiSelectColumn,
    numberColumn,
    richSelectColumn,
    textColumn,
    type CellEditCommit,
    type GridColumnDef,
    type GridStatusBarOptions,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { CITIES, makeAccounts, SAMPLE_CSV, TAGS, type Account } from "./accounts";

const LOCALE = "en-US";

const columns: GridColumnDef<Account>[] = [
    textColumn<Account>("name", { header: "Customer", size: 220 }),
    bigintColumn<Account>("accountNumber", { header: "Account no.", size: 210 }),
    numberColumn<Account>("balance", {
        size: 140,
        locale: LOCALE,
        format: { style: "currency", currency: "USD" },
        meta: { editable: true, footer: "sum" },
    }),
    multiSelectColumn<Account>("tags", {
        valueOptions: TAGS,
        size: 230,
        meta: { editable: true },
    }),
    // 100,000 towns: the editor searches them all and draws only the rows in view.
    richSelectColumn<Account>("city", {
        valueOptions: CITIES,
        size: 200,
        meta: { editable: true },
    }),
    dateColumn<Account>("opened", { size: 130, locale: LOCALE, format: { dateStyle: "medium" } }),
    longTextColumn<Account>("notes", { size: 260, maxLength: 500, meta: { editable: true } }),
];

const COLUMN_TOOLS = { duplicate: true, rename: true, addColumn: true };
const STATUS_BAR: GridStatusBarOptions = {
    panels: [
        { panel: "totalAndFilteredRowCount" },
        { panel: "selectedRowCount", align: "center" },
        { panel: "aggregation", align: "right", aggregations: ["count", "sum", "avg"] },
    ],
};
const FEATURES = { quickFilter: true } as const;
const AUTO_COLUMNS = { overrides: { description: { size: 380 } } };
const CSV_FEATURES = { pagination: false } as const;
const accountId = (a: Account) => String(a.id);

const SHEETS = [
    { value: "accounts", label: "Accounts" },
    { value: "csv", label: "Pasted CSV" },
] as const;
type Sheet = (typeof SHEETS)[number]["value"];

export default function DataTypesStudioDemo(): JSX.Element {
    const [sheet, setSheet] = useState<Sheet>("accounts");
    return (
        <>
            <ControlBar>
                <Choices label="Sheet" value={sheet} options={SHEETS} onChange={setSheet} />
            </ControlBar>
            {sheet === "accounts" ? <Accounts /> : <PastedCsv />}
        </>
    );
}

function Accounts(): JSX.Element {
    const [rows, setRows] = useState(() => makeAccounts(2_000));
    const onCommit = useCallback(
        (change: CellEditCommit<Account>) =>
            setRows((old) => old.map((r) => (r.id === change.row.id ? change.newRow! : r))),
        [],
    );
    return (
        <Grid
            data={rows}
            columns={columns}
            getRowId={accountId}
            formulas
            columnTools={COLUMN_TOOLS}
            cellSelection
            statusBar={STATUS_BAR}
            features={FEATURES}
            onCellEditCommit={onCommit}
            initialPageSize={50}
            height={560}
        />
    );
}

type Row = Record<string, unknown>;

/** The CSV is read like a file; the grid then builds a column per field from the rows' values. */
function PastedCsv(): JSX.Element {
    const [text, setText] = useState(SAMPLE_CSV);
    const [rows, setRows] = useState<Row[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const build = async () => {
        setError(null);
        try {
            const file = new File([text], "pasted.csv", { type: "text/csv" });
            const result = await importFile<Row>(file, { headerRow: true });
            setRows(result.rows);
        } catch (e) {
            setRows(null);
            setError(e instanceof Error ? e.message : String(e));
        }
    };

    return (
        <Stack useFlexGap sx={{ gap: 2 }}>
            <TextField
                label="CSV"
                multiline
                minRows={4}
                maxRows={10}
                value={text}
                onChange={(event) => setText(event.target.value)}
                slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: "monospace" } } }}
            />
            <ControlBar>
                <Button variant="contained" size="small" onClick={() => void build()}>
                    Build columns
                </Button>
                {rows && (
                    <ValueRow
                        label="Fields"
                        value={Object.keys(rows[0] ?? {}).length.toLocaleString(LOCALE)}
                    />
                )}
            </ControlBar>
            {error && <Alert severity="error">{error}</Alert>}
            {rows && (
                <Grid
                    data={rows}
                    autoColumns={AUTO_COLUMNS}
                    columnTools={COLUMN_TOOLS}
                    formulas
                    statusBar={STATUS_BAR}
                    cellSelection
                    height={360}
                    features={CSV_FEATURES}
                />
            )}
        </Stack>
    );
}
`;export{e as default};