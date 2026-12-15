var e=`// The sales forecast sheet: 2026 actuals per category, a 2027 forecast from growth inputs and a
// price scenario, totals and lookups, all as formulas the grid computes.
import {
    colorScale,
    createFormulaEngine,
    dataBar,
    numberColumn,
    textColumn,
    type ConditionalFormatRule,
    type GridCellRange,
    type GridColumnDef,
    type GridMergedCell,
} from "../../../../../index";
import { CATEGORIES, hash01 } from "../../data/entities";
import type { SheetRow } from "./datasets";
import type { StudioText } from "./text";

/** Columns A to H, in this order. */
export const FORECAST_FIELDS = ["line", "q1", "q2", "q3", "q4", "year", "growth", "share"] as const;
const QUARTERS = ["q1", "q2", "q3", "q4"] as const;
const LETTER: Record<string, string> = { q1: "B", q2: "C", q3: "D", q4: "E" };

type LabelKey = keyof StudioText["forecast"];
/** A forecast row keeps the key of its label, so a language switch renames it in place. */
export type ForecastRow = SheetRow & {
    labelKey?: LabelKey;
    kind: "title" | "line" | "total" | "input";
};

const CATEGORY_COUNT = CATEGORIES.length;
// Sheet rows, 1-based as formulas count them.
const ACTUAL_FIRST = 2;
const ACTUAL_TOTAL = ACTUAL_FIRST + CATEGORY_COUNT;
const PLAN_TITLE = ACTUAL_TOTAL + 1;
const PLAN_FIRST = PLAN_TITLE + 1;
const PLAN_TOTAL = PLAN_FIRST + CATEGORY_COUNT;
const SCENARIO_TITLE = PLAN_TOTAL + 1;
const PRICE_ROW = SCENARIO_TITLE + 1;
const BEST_ROW = PRICE_ROW + 1;
const LARGEST_ROW = BEST_ROW + 1;

const actual = (category: number, quarter: number) =>
    Math.round((180_000 + hash01(41, category, quarter) * 120_000) / 100) * 100;

const title = (key: LabelKey, at: number): ForecastRow => ({
    id: \`r\${at}\`,
    kind: "title",
    labelKey: key,
    line: key,
});

export function forecastRows(text: StudioText): ForecastRow[] {
    const rows: ForecastRow[] = [title("actuals", 1)];
    const sum = (q: string, first: number, last: number) =>
        \`=SUM(\${LETTER[q]}\${first}:\${LETTER[q]}\${last})\`;
    CATEGORIES.forEach((c, k) => {
        const at = ACTUAL_FIRST + k;
        rows.push({
            id: \`r\${at}\`,
            kind: "line",
            line: c.name,
            ...Object.fromEntries(QUARTERS.map((q, i) => [q, actual(k, i)])),
            year: \`=SUM(B\${at}:E\${at})\`,
            growth: Math.round((0.03 + hash01(43, k) * 0.09) * 100) / 100,
            share: \`=F\${at}/F$\${ACTUAL_TOTAL}\`,
        });
    });
    rows.push({
        id: \`r\${ACTUAL_TOTAL}\`,
        kind: "total",
        labelKey: "total",
        line: "total",
        ...Object.fromEntries(QUARTERS.map((q) => [q, sum(q, ACTUAL_FIRST, ACTUAL_TOTAL - 1)])),
        year: \`=SUM(F\${ACTUAL_FIRST}:F\${ACTUAL_TOTAL - 1})\`,
        growth: null,
        share: \`=SUM(H\${ACTUAL_FIRST}:H\${ACTUAL_TOTAL - 1})\`,
    });
    rows.push(title("plan", PLAN_TITLE));
    CATEGORIES.forEach((c, k) => {
        const at = PLAN_FIRST + k;
        const from = ACTUAL_FIRST + k;
        rows.push({
            id: \`r\${at}\`,
            kind: "line",
            line: c.name,
            ...Object.fromEntries(
                QUARTERS.map((q) => [
                    q,
                    \`=ROUND(\${LETTER[q]}\${from}*(1+$G\${from})*(1+$G$\${PRICE_ROW}), -2)\`,
                ]),
            ),
            year: \`=SUM(B\${at}:E\${at})\`,
            growth: \`=F\${at}/F\${from}-1\`,
            share: \`=F\${at}/F$\${PLAN_TOTAL}\`,
        });
    });
    rows.push({
        id: \`r\${PLAN_TOTAL}\`,
        kind: "total",
        labelKey: "total",
        line: "total",
        ...Object.fromEntries(QUARTERS.map((q) => [q, sum(q, PLAN_FIRST, PLAN_TOTAL - 1)])),
        year: \`=SUM(F\${PLAN_FIRST}:F\${PLAN_TOTAL - 1})\`,
        growth: \`=F\${PLAN_TOTAL}/F\${ACTUAL_TOTAL}-1\`,
        share: \`=SUM(H\${PLAN_FIRST}:H\${PLAN_TOTAL - 1})\`,
    });
    rows.push(title("scenario", SCENARIO_TITLE));
    rows.push({
        id: \`r\${PRICE_ROW}\`,
        kind: "input",
        labelKey: "priceChange",
        line: "priceChange",
        growth: 0.02,
    });
    const plan = (col: string) => \`\${col}\${PLAN_FIRST}:\${col}\${PLAN_TOTAL - 1}\`;
    rows.push({
        id: \`r\${BEST_ROW}\`,
        kind: "input",
        labelKey: "bestQuarter",
        line: "bestQuarter",
        q1: \`=INDEX({"Q1","Q2","Q3","Q4"}, MATCH(MAX(B\${PLAN_TOTAL}:E\${PLAN_TOTAL}), B\${PLAN_TOTAL}:E\${PLAN_TOTAL}, 0))\`,
    });
    rows.push({
        id: \`r\${LARGEST_ROW}\`,
        kind: "input",
        labelKey: "largestLine",
        line: "largestLine",
        q1: \`=XLOOKUP(MAX(\${plan("F")}), \${plan("F")}, \${plan("A")})\`,
    });
    return relabel(rows, text);
}

/** Labels in the sheet's language; rows without a label key stay as they are. */
export const relabel = (rows: readonly ForecastRow[], text: StudioText): ForecastRow[] =>
    rows.map((r) =>
        r.labelKey && r.line !== text.forecast[r.labelKey]
            ? { ...r, line: text.forecast[r.labelKey] }
            : r,
    );

/** Titles span the sheet; lookup results span the four quarters. */
export const FORECAST_MERGES: readonly GridMergedCell[] = [
    { id: "r1", field: "line", colSpan: FORECAST_FIELDS.length },
    { id: \`r\${PLAN_TITLE}\`, field: "line", colSpan: FORECAST_FIELDS.length },
    { id: \`r\${SCENARIO_TITLE}\`, field: "line", colSpan: FORECAST_FIELDS.length },
    { id: \`r\${BEST_ROW}\`, field: "q1", colSpan: 4 },
    { id: \`r\${LARGEST_ROW}\`, field: "q1", colSpan: 4 },
];

const WHOLE: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };
const PERCENT: Intl.NumberFormatOptions = { style: "percent", maximumFractionDigits: 1 };

export function forecastColumns(text: StudioText): GridColumnDef<ForecastRow>[] {
    const h = text.fields;
    return [
        textColumn<ForecastRow>("line", { header: h.line, size: 170, meta: { editable: true } }),
        ...QUARTERS.map((q) =>
            numberColumn<ForecastRow>(q, {
                header: h[q],
                size: 120,
                format: WHOLE,
                meta: { editable: true },
            }),
        ),
        numberColumn<ForecastRow>("year", {
            header: h.year,
            size: 130,
            format: WHOLE,
            meta: { editable: true },
        }),
        numberColumn<ForecastRow>("growth", {
            header: h.growth,
            size: 110,
            format: PERCENT,
            meta: { editable: true },
        }),
        numberColumn<ForecastRow>("share", {
            header: h.share,
            size: 110,
            format: PERCENT,
            meta: { editable: true },
        }),
    ];
}

export const FORECAST_FORMATS: readonly ConditionalFormatRule<ForecastRow>[] = [
    {
        columns: ["growth"],
        when: (_, row) => row.kind !== "input",
        style: colorScale({ min: -0.1, max: 0.2, colors: ["error", "transparent", "success"] }),
    },
    {
        columns: ["share"],
        when: (_, row) => row.kind === "line",
        style: dataBar({ min: 0, max: 0.5 }),
    },
];

const range = (first: number, last: number, from: string, to: string): GridCellRange => ({
    start: { rowIndex: first - 1, columnId: from },
    end: { rowIndex: last - 1, columnId: to },
});

/** The 2027 lines by quarter. */
export const QUARTER_RANGES: readonly GridCellRange[] = [
    range(PLAN_FIRST, PLAN_TOTAL - 1, "line", "q4"),
];
/** The 2027 lines by their year total. */
export const SHARE_RANGES: readonly GridCellRange[] = [
    range(PLAN_FIRST, PLAN_TOTAL - 1, "line", "line"),
    range(PLAN_FIRST, PLAN_TOTAL - 1, "year", "year"),
];

/** The sheet's computed values, formulas evaluated: what a workbook gets while the sheet is closed. */
export const forecastValues = (rows: readonly ForecastRow[]): ForecastRow[] => {
    const engine = createFormulaEngine({
        rows: rows as ForecastRow[],
        columns: [...FORECAST_FIELDS],
        getRowId: (r: ForecastRow) => r.id,
    });
    return rows.map((row, i) => {
        const out: ForecastRow = { ...row };
        for (const field of FORECAST_FIELDS) out[field] = engine.getValueAt(i, field);
        return out;
    });
};
`;export{e as default};