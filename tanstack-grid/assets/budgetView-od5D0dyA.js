var e=`import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { useMemo, type JSX } from "react";
import {
    csCZ,
    enUS,
    Grid,
    numberColumn,
    progressColumn,
    textColumn,
    type GridColumnDef,
} from "../../../index";
import { BUDGETS, spendByCategory, type Category, type Txn } from "./ledgerData";
import { categoryName, LEDGER_TEXT, type Lang } from "./ledgerText";

interface BudgetLine {
    category: Category;
    budget: number;
    actual: number;
    /** Percent of the budget spent. */
    used: number;
    left: number;
}

const FEATURES = {
    pagination: false,
    toolbar: false,
    groupingZone: false,
    selectionColumn: false,
    grouping: false,
} as const;

const usedColor = (value: unknown) =>
    (value as number) > 100 ? "error" : (value as number) > 85 ? "warning" : "success";

const lineId = (l: BudgetLine) => l.category;

export const shiftMonth = (month: string, by: number): string => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + by, 1);
    return \`\${d.getFullYear()}-\${String(d.getMonth() + 1).padStart(2, "0")}\`;
};

/** Budget against money out per category for one month. */
export function BudgetView({
    txns,
    month,
    lang,
    lastMonth,
    onMonth,
}: {
    txns: readonly Txn[];
    month: string;
    lang: Lang;
    lastMonth: string;
    onMonth: (month: string) => void;
}): JSX.Element {
    const t = LEDGER_TEXT[lang];
    const lines = useMemo(() => {
        const spend = spendByCategory(txns, month);
        return (Object.keys(BUDGETS) as Category[]).map((category): BudgetLine => {
            const budget = BUDGETS[category] ?? 0;
            const actual = Math.round((spend.get(category) ?? 0) * 100) / 100;
            return {
                category,
                budget,
                actual,
                used: budget ? Math.round((actual / budget) * 1000) / 10 : 0,
                left: Math.round((budget - actual) * 100) / 100,
            };
        });
    }, [txns, month]);
    const columns = useMemo((): GridColumnDef<BudgetLine>[] => {
        const czk = { style: "currency", currency: "CZK", maximumFractionDigits: 0 } as const;
        return [
            textColumn<BudgetLine>("category", {
                header: t.category,
                size: 180,
                cell: (info) => categoryName(lang, info.getValue() as string),
            }),
            numberColumn<BudgetLine>("budget", {
                header: t.budgetCol,
                size: 160,
                locale: t.tag,
                format: czk,
                meta: { footer: "sum" },
            }),
            numberColumn<BudgetLine>("actual", {
                header: t.actual,
                size: 140,
                locale: t.tag,
                format: czk,
                meta: { footer: "sum" },
            }),
            progressColumn<BudgetLine>("used", {
                header: t.used,
                size: 220,
                color: usedColor,
                flex: 1,
            }),
            numberColumn<BudgetLine>("left", {
                header: t.left,
                size: 150,
                locale: t.tag,
                format: czk,
                meta: {
                    footer: "sum",
                    cellClassRules: { "ledger-over": (p) => (p.value as number) < 0 },
                },
            }),
        ];
    }, [lang, t]);
    const [y, m] = month.split("-").map(Number);
    const title = new Intl.DateTimeFormat(t.tag, { month: "long", year: "numeric" }).format(
        new Date(y, m - 1, 1),
    );
    return (
        <Stack useFlexGap sx={{ gap: 1 }}>
            <Stack direction="row" useFlexGap sx={{ alignItems: "center", gap: 1 }}>
                <Tooltip title={t.previous}>
                    <IconButton
                        aria-label={t.previous}
                        onClick={() => onMonth(shiftMonth(month, -1))}
                    >
                        <ChevronLeftIcon />
                    </IconButton>
                </Tooltip>
                <Typography
                    variant="subtitle1"
                    component="h2"
                    aria-live="polite"
                    sx={{ minWidth: 180, textAlign: "center", textTransform: "capitalize" }}
                >
                    {title}
                </Typography>
                <Tooltip title={t.next}>
                    <span>
                        <IconButton
                            aria-label={t.next}
                            disabled={month >= lastMonth}
                            onClick={() => onMonth(shiftMonth(month, 1))}
                        >
                            <ChevronRightIcon />
                        </IconButton>
                    </span>
                </Tooltip>
            </Stack>
            <Grid
                data={lines}
                columns={columns}
                getRowId={lineId}
                features={FEATURES}
                locale={lang === "cs" ? csCZ : enUS}
                aria-label={t.budget}
                height={460}
            />
        </Stack>
    );
}
`;export{e as default};