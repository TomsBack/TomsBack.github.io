var e=`import { useMemo, useState, type JSX } from "react";

import Grid, {
    createGridColumnHelper,
    numberColumn,
    textColumn,
    type GridCellSpanParams,
    type GridColumnDef,
    type GridMergedCell,
    type GridState,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";

interface Slot {
    id: string;
    day: string;
    time: string;
    roomA: string;
    roomB: string;
    roomC: string;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const TIMES = ["8:00", "9:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"];
const COURSES = ["Algebra", "Biology", "Chemistry", "Drawing", "English", "French", "Geography"];

// Some courses run two or three hours in a row, so equal values sit next to each other.
const course = (d: number, t: number, room: number) =>
    COURSES[(Math.floor((t + d + room) / (room + 2)) * 3 + d + room) % COURSES.length];

const makeTimetable = (): Slot[] =>
    DAYS.flatMap((day, d) =>
        TIMES.map((time, t) =>
            t === 4
                ? { id: \`\${d}-\${t}\`, day, time, roomA: "Lunch", roomB: "", roomC: "" }
                : {
                      id: \`\${d}-\${t}\`,
                      day,
                      time,
                      roomA: course(d, t, 0),
                      roomB: course(d, t, 1),
                      roomC: course(d, t, 2),
                  },
        ),
    );

const lunchSpan = ({ row }: GridCellSpanParams<Slot>) => (row.roomA === "Lunch" ? 3 : 1);

const timetableColumns: GridColumnDef<Slot>[] = [
    textColumn("day", { header: "Day", size: 130 }),
    textColumn("time", { header: "Time", size: 90, meta: { rowSpanning: false } }),
    textColumn("roomA", { header: "Room A", size: 160, meta: { colSpan: lunchSpan } }),
    textColumn("roomB", { header: "Room B", size: 160 }),
    textColumn("roomC", { header: "Room C", size: 160 }),
];

interface Line {
    id: string;
    section: string;
    item: string;
    qty: number;
    price: number;
    note: string;
}

const LINES: Line[] = [
    { id: "1", section: "Hardware", item: "Laptop 14 inch", qty: 4, price: 1290, note: "" },
    { id: "2", section: "Hardware", item: "Docking station", qty: 4, price: 210, note: "" },
    { id: "3", section: "Hardware", item: "Monitor 27 inch", qty: 6, price: 340, note: "" },
    { id: "4", section: "Software", item: "Office suite", qty: 10, price: 99, note: "" },
    { id: "5", section: "Software", item: "Design tools", qty: 3, price: 600, note: "" },
    { id: "6", section: "Services", item: "Setup", qty: 8, price: 45, note: "" },
    { id: "7", section: "Services", item: "Training day", qty: 2, price: 900, note: "" },
    { id: "8", section: "Services", item: "Support year", qty: 1, price: 1500, note: "" },
];

const linesTotal = LINES.reduce((sum, l) => sum + l.qty * l.price, 0);
const SUMMARY: Line[] = [
    { id: "net", section: "", item: "Net", qty: 0, price: linesTotal, note: "" },
    { id: "tax", section: "", item: "Tax 21%", qty: 0, price: linesTotal * 0.21, note: "" },
    { id: "due", section: "", item: "Total due", qty: 0, price: linesTotal * 1.21, note: "" },
];
const INVOICE = [...LINES, ...SUMMARY];
const INVOICE_PINS: GridState["rowPinning"] = { top: [], bottom: ["net", "tax", "due"] };
const SUMMARY_IDS = new Set(SUMMARY.map((l) => l.id));
const NOTES: GridMergedCell[] = [
    { id: "1", field: "note", rowSpan: 3 },
    { id: "6", field: "note", rowSpan: 3 },
];
const NOTE_TEXT: Record<string, string> = {
    "1": "Ships from the Brno warehouse",
    "6": "Booked for the week of 9 March",
};

const summarySpan = ({ id }: GridCellSpanParams<Line>) => (SUMMARY_IDS.has(id) ? 4 : 1);
const usd = { style: "currency", currency: "USD" } as const;
const helper = createGridColumnHelper<Line>();
const invoiceColumns: GridColumnDef<Line>[] = [
    helper.group({
        id: "what",
        header: "Item",
        columns: [
            textColumn("section", { header: "Section", size: 120 }),
            textColumn("item", {
                header: "Description",
                size: 200,
                // Summary rows put their label across the item and amount columns.
                meta: { colSpan: summarySpan },
            }),
        ],
    }),
    helper.group({
        id: "amount",
        header: "Amount",
        columns: [
            numberColumn("qty", { header: "Qty", size: 80, meta: { rowSpanning: false } }),
            numberColumn("price", {
                header: "Unit price",
                size: 120,
                locale: "en-US",
                format: usd,
                meta: { rowSpanning: false },
            }),
            numberColumn<Line>((l) => (SUMMARY_IDS.has(l.id) ? l.price : l.qty * l.price), {
                id: "total",
                header: "Total",
                size: 130,
                locale: "en-US",
                format: usd,
                meta: { rowSpanning: false },
            }),
        ],
    }),
    textColumn<Line>((l) => NOTE_TEXT[l.id] ?? "", { id: "note", header: "Note", size: 240 }),
];

interface BigRow {
    id: number;
    region: string;
    store: string;
    month: string;
    sales: number;
}

const REGIONS = ["North", "South", "East", "West", "Central"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const BIG_ROWS = 100_000;
let bigRows: BigRow[] | undefined;
const makeBig = () =>
    (bigRows ??= Array.from({ length: BIG_ROWS }, (_, i) => ({
        id: i + 1,
        region: REGIONS[Math.floor(i / 20_000)],
        store: \`Store \${Math.floor(i / 120) + 1}\`,
        month: MONTHS[Math.floor(i / 20) % MONTHS.length],
        sales: (i * 7919) % 10_000,
    })));

const bigColumns: GridColumnDef<BigRow>[] = [
    textColumn("region", { header: "Region", size: 120 }),
    textColumn("store", { header: "Store", size: 130 }),
    textColumn("month", { header: "Month", size: 100 }),
    numberColumn("id", { header: "Order", size: 100, meta: { rowSpanning: false } }),
    numberColumn("sales", { header: "Sales", size: 120, meta: { rowSpanning: false } }),
];

type Sheet = "timetable" | "invoice" | "big";
const SHEETS = [
    { value: "timetable", label: "Timetable" },
    { value: "invoice", label: "Invoice" },
    { value: "big", label: "100,000 rows" },
] as const;
const ON_OFF = [
    { value: "on", label: "On" },
    { value: "off", label: "Off" },
] as const;

const slotId = (s: { id: string | number }) => String(s.id);
const FEATURES = { pagination: false, groupingZone: false };

export default function MergedCellsDemo(): JSX.Element {
    const [sheet, setSheet] = useState<Sheet>("timetable");
    const [spanning, setSpanning] = useState<"on" | "off">("on");
    const timetable = useMemo(() => makeTimetable(), []);
    const big = useMemo(() => (sheet === "big" ? makeBig() : null), [sheet]);
    const on = spanning === "on";
    return (
        <>
            <ControlBar>
                <Choices label="Sheet" value={sheet} options={SHEETS} onChange={setSheet} />
                <Choices
                    label="Row spanning"
                    value={spanning}
                    options={ON_OFF}
                    onChange={setSpanning}
                />
                <ValueRow
                    label="Rows"
                    value={(sheet === "big"
                        ? BIG_ROWS
                        : sheet === "invoice"
                          ? INVOICE.length
                          : timetable.length
                    ).toLocaleString("en-US")}
                />
            </ControlBar>
            {sheet === "timetable" && (
                <Grid
                    key="timetable"
                    data={timetable}
                    columns={timetableColumns}
                    getRowId={slotId}
                    rowSpanning={on}
                    height={560}
                    features={FEATURES}
                    cellSelection
                />
            )}
            {sheet === "invoice" && (
                <Grid
                    key="invoice"
                    data={INVOICE}
                    columns={invoiceColumns}
                    getRowId={slotId}
                    rowSpanning={on}
                    mergedCells={NOTES}
                    initialRowPinning={INVOICE_PINS}
                    height={480}
                    features={FEATURES}
                />
            )}
            {big && (
                <Grid
                    key="big"
                    data={big}
                    columns={bigColumns}
                    getRowId={slotId}
                    rowSpanning={on}
                    height={560}
                    features={FEATURES}
                />
            )}
        </>
    );
}
`;export{e as default};