var e=`import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useMemo, useState, type JSX } from "react";
import Grid, {
    bigintColumn,
    dateColumn,
    longTextColumn,
    multiSelectColumn,
    numberColumn,
    richSelectColumn,
    textColumn,
    type CellEditCommit,
    type GridColumnDef,
} from "../../../index";
import { makeEmployees, type Employee as BaseEmployee } from "../../data/d1-employees";
import { ControlBar, LabeledControl } from "../../shell/controls";

interface Employee extends BaseEmployee {
    skills: string[];
    office: string;
    notes: string;
    account: bigint;
    change: number;
}

const SKILLS = ["React", "SQL", "Design", "Sales", "Rust", "Writing", "Support"];
// 5,000 offices: the rich select editor searches and shows only the rows in view.
const OFFICES = Array.from({ length: 5000 }, (_, i) => \`Office \${String(i + 1).padStart(4, "0")}\`);

const initialRows: Employee[] = makeEmployees(200).map((e, i) => ({
    ...e,
    skills: SKILLS.filter((_, k) => (i * 7 + k * 3) % 5 === 0),
    office: OFFICES[(i * 37) % OFFICES.length],
    notes: i % 3 === 0 ? \`Reviewed in Q\${(i % 4) + 1}.\\nNext review in six months.\` : "",
    account: 9007199254740991n + BigInt(i * 1013),
    change: ((i * 53) % 41) - 20,
}));
const LOCALE = "en-US";
const CURRENCIES = ["USD", "EUR", "JPY"] as const;
const DATE_STYLES = ["short", "medium", "long"] as const;

type Currency = (typeof CURRENCIES)[number];
type DateStyle = (typeof DATE_STYLES)[number];

const buildColumns = (currency: Currency, dateStyle: DateStyle): GridColumnDef<Employee>[] => [
    numberColumn<Employee>("id", { header: "ID", size: 70, format: { useGrouping: false } }),
    textColumn<Employee>("name"),
    // Takes the width the other columns leave, never less than 240 px.
    textColumn<Employee>("email", { flex: 1, minSize: 240 }),
    numberColumn<Employee>("salary", {
        locale: LOCALE,
        format: { style: "currency", currency, maximumFractionDigits: 0 },
    }),
    numberColumn<Employee>("bonus", {
        locale: LOCALE,
        format: { style: "percent", minimumFractionDigits: 1 },
    }),
    numberColumn<Employee>("rating", { locale: LOCALE, size: 90 }),
    dateColumn<Employee>("startDate", {
        header: "Start date",
        locale: LOCALE,
        format: { dateStyle },
    }),
    multiSelectColumn<Employee>("skills", {
        valueOptions: SKILLS,
        size: 220,
        meta: { editable: true },
    }),
    richSelectColumn<Employee>("office", { valueOptions: OFFICES, meta: { editable: true } }),
    longTextColumn<Employee>("notes", { maxLength: 200, size: 200, meta: { editable: true } }),
    bigintColumn<Employee>("account", { size: 190, meta: { footer: "sum" } }),
    numberColumn<Employee>("change", {
        header: "Change (by size)",
        locale: LOCALE,
        meta: { sortingOptions: { absolute: true } },
    }),
];

const COLUMN_TOOLS = { duplicate: true, rename: true, addColumn: true };

export default function ColumnTypesDemo(): JSX.Element {
    const [currency, setCurrency] = useState<Currency>("USD");
    const [dateStyle, setDateStyle] = useState<DateStyle>("medium");
    const columns = useMemo(() => buildColumns(currency, dateStyle), [currency, dateStyle]);
    const [rows, setRows] = useState(initialRows);
    const onCommit = (change: CellEditCommit<Employee>) =>
        setRows((old) => old.map((r) => (r.id === change.row.id ? change.newRow! : r)));

    return (
        <>
            <ControlBar>
                <LabeledControl label="Currency" id="column-types-currency">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={currency}
                            aria-labelledby={labelId}
                            onChange={(_, next: Currency | null) => next && setCurrency(next)}
                        >
                            {CURRENCIES.map((c) => (
                                <ToggleButton key={c} value={c}>
                                    {c}
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                <LabeledControl label="Date style" id="column-types-date">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={dateStyle}
                            aria-labelledby={labelId}
                            onChange={(_, next: DateStyle | null) => next && setDateStyle(next)}
                        >
                            {DATE_STYLES.map((s) => (
                                <ToggleButton key={s} value={s}>
                                    {s[0].toUpperCase() + s.slice(1)}
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={(r) => String(r.id)}
                height={480}
                initialPageSize={25}
                formulas
                columnTools={COLUMN_TOOLS}
                onCellEditCommit={onCommit}
            />
        </>
    );
}
`;export{e as default};