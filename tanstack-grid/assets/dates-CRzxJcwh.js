var e=`import type { ColumnFiltersState } from "@tanstack/react-table";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { AdapterLuxon } from "@mui/x-date-pickers/AdapterLuxon";
import { AdapterMoment } from "@mui/x-date-pickers/AdapterMoment";
import { cs } from "date-fns/locale/cs";
import dayjs from "dayjs";
import "dayjs/locale/cs.js";
import { DateTime } from "luxon";
import moment from "moment";
import "moment/locale/cs.js";
import { useCallback, useMemo, useState } from "react";

import Grid, {
    dateColumn,
    GridAdapterDateFns,
    type GridColumnDef,
    type GridDateAdapterClass,
    type PickerAdapterClass,
    numberColumn,
    type OnCellEditCommit,
    textColumn,
} from "../../../index";
import { GridAdapterDayjs } from "../../../dates/dayjs";
import { GridAdapterMoment } from "../../../dates/moment";
import { GridAdapterTemporal } from "../../../dates/temporal";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { makeDateRows, type DateRow } from "./dateRows";

type Library = "date-fns" | "dayjs" | "moment" | "temporal" | "luxon";
type Language = "en" | "cs";

const LIBRARIES = [
    { value: "date-fns", label: "date-fns" },
    { value: "dayjs", label: "Day.js" },
    { value: "moment", label: "Moment" },
    { value: "temporal", label: "Temporal" },
    { value: "luxon", label: "Luxon" },
] as const;

const LANGUAGES = [
    { value: "en", label: "English" },
    { value: "cs", label: "Čeština" },
] as const;

// The grid's adapter, and the MUI X adapter the app's pickers use with it. Luxon has no grid
// adapter: the grid reads its values through the app's MUI X adapter.
const SETUP: Record<Library, { grid?: GridDateAdapterClass<any>; picker: PickerAdapterClass }> = {
    "date-fns": { grid: GridAdapterDateFns, picker: AdapterDateFns },
    dayjs: { grid: GridAdapterDayjs, picker: AdapterDayjs },
    moment: { grid: GridAdapterMoment, picker: AdapterMoment },
    // MUI X has no Temporal adapter: its pickers work in Date and the grid converts.
    temporal: { grid: GridAdapterTemporal, picker: AdapterDateFns },
    luxon: { picker: AdapterLuxon },
};

// \`adapterLocale\` as each MUI X adapter takes Czech: date-fns wants its \`Locale\` object.
const czechFor = (picker: PickerAdapterClass): unknown => (picker === AdapterDateFns ? cs : "cs");

const zone = () => Temporal.Now.timeZoneId();

/** One library's values for the shared rows: hire dates are date-only, logins are instants. */
const toLibrary = (library: Library, rows: readonly DateRow<Date>[]): DateRow<unknown>[] => {
    const convert: (date: Date, dateOnly: boolean) => unknown =
        library === "dayjs"
            ? (d) => dayjs(d)
            : library === "luxon"
              ? (d) => DateTime.fromJSDate(d)
              : library === "moment"
                ? (d) => moment(d)
                : library === "temporal"
                  ? (d, dateOnly) =>
                        dateOnly
                            ? Temporal.PlainDate.from({
                                  year: d.getFullYear(),
                                  month: d.getMonth() + 1,
                                  day: d.getDate(),
                              })
                            : Temporal.Instant.fromEpochMilliseconds(
                                  d.getTime(),
                              ).toZonedDateTimeISO(zone())
                  : (d) => d;
    return rows.map((r) => ({
        ...r,
        hired: convert(r.hired, true),
        lastLogin: convert(r.lastLogin, false),
    }));
};

const pad = (n: number) => String(n).padStart(2, "0");
const day = (d: Date) => \`\${d.getFullYear()}-\${pad(d.getMonth() + 1)}-\${pad(d.getDate())}\`;

/** The value's type and day, as the grid handed it back. */
const describe = (value: unknown): string => {
    if (value == null || value === "") return "None";
    if (value instanceof Date) return \`Date \${day(value)}\`;
    if (dayjs.isDayjs(value)) return \`Dayjs \${value.format("YYYY-MM-DD")}\`;
    if (moment.isMoment(value)) return \`Moment \${value.format("YYYY-MM-DD")}\`;
    if (DateTime.isDateTime(value)) return \`Luxon \${value.toISODate()}\`;
    if (value instanceof Temporal.PlainDate) return \`Temporal.PlainDate \${value.toString()}\`;
    if (value instanceof Temporal.ZonedDateTime)
        return \`Temporal.ZonedDateTime \${value.toPlainDate().toString()}\`;
    return typeof value;
};

/** The first operand of a column's condition filter. */
const firstOperand = (filters: ColumnFiltersState, columnId: string): unknown => {
    const value = filters.find((f) => f.id === columnId)?.value as
        | { rules?: { children: { kind: string; value?: unknown }[] } }
        | undefined;
    const rule = value?.rules?.children.find((c) => c.kind === "rule");
    return Array.isArray(rule?.value) ? rule.value[0] : rule?.value;
};

const columns: GridColumnDef<DateRow<unknown>>[] = [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", { size: 170 }),
    dateColumn("hired", {
        header: "Hired",
        size: 150,
        meta: { editable: true, footer: "min" },
    }),
    dateColumn("lastLogin", {
        header: "Last login",
        size: 210,
        format: { dateStyle: "medium", timeStyle: "short" },
        meta: { footer: "max" },
    }),
];

const BASE_ROWS = makeDateRows(300);

export default function DatesDemo() {
    const [library, setLibrary] = useState<Library>("date-fns");
    const [language, setLanguage] = useState<Language>("en");
    return (
        <>
            <ControlBar>
                <Choices
                    label="Library"
                    value={library}
                    options={LIBRARIES}
                    onChange={setLibrary}
                />
                <Choices
                    label="Language"
                    value={language}
                    options={LANGUAGES}
                    onChange={setLanguage}
                />
            </ControlBar>
            {/* A new grid per library: each starts from the same rows and state. */}
            <LibraryGrid key={library} library={library} language={language} />
        </>
    );
}

function LibraryGrid({ library, language }: { library: Library; language: Language }) {
    const [rows, setRows] = useState(() => toLibrary(library, BASE_ROWS));
    const [lastEdit, setLastEdit] = useState<unknown>(null);
    const [filters, setFilters] = useState<ColumnFiltersState>([]);
    const { grid, picker } = SETUP[library];
    const commit = useCallback<OnCellEditCommit<DateRow<unknown>>>(({ rowId, columnId, value }) => {
        setRows((all) =>
            all.map((r) => (String(r.id) === rowId ? { ...r, [columnId]: value } : r)),
        );
        setLastEdit(value);
    }, []);
    const operand = useMemo(() => firstOperand(filters, "hired"), [filters]);
    return (
        <LocalizationProvider
            dateAdapter={picker}
            adapterLocale={language === "cs" ? czechFor(picker) : undefined}
        >
            <ControlBar>
                <ValueRow label="Last edit" value={describe(lastEdit)} />
                <ValueRow label="Filter value" value={describe(operand)} />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                dateAdapter={grid}
                locale={language === "cs" ? "cs-CZ" : "en-US"}
                getRowId={(r) => String(r.id)}
                onCellEditCommit={commit}
                columnFilters={filters}
                onColumnFiltersChange={setFilters}
                initialPageSize={10}
                height={460}
            />
        </LocalizationProvider>
    );
}
`;export{e as default};