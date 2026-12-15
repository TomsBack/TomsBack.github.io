var e=`import RepeatIcon from "@mui/icons-material/Repeat";
import {
    booleanColumn,
    dateColumn,
    memoizedFormatter,
    numberColumn,
    textColumn,
    type GridColumnDef,
} from "../../../index";
import { CATEGORIES, splitGap, type Currency, type Txn } from "./ledgerData";
import { accountName, categoryName, LEDGER_TEXT, type Lang } from "./ledgerText";

const money = (tag: string, currency: Currency) =>
    memoizedFormatter<number, string>((v) =>
        new Intl.NumberFormat(tag, { style: "currency", currency }).format(v),
    );

export type MoneyFormats = Record<Currency, (v: number) => string>;

export const moneyFormats = (lang: Lang): MoneyFormats => {
    const tag = LEDGER_TEXT[lang].tag;
    return { CZK: money(tag, "CZK"), EUR: money(tag, "EUR"), USD: money(tag, "USD") };
};

export interface LedgerColumnDeps {
    lang: Lang;
    /** The parent of a split part, for its validation. */
    parentOf: (t: Txn) => Txn | undefined;
}

/** Every column of the transactions grid, in the chosen language. */
export function ledgerColumns({ lang, parentOf }: LedgerColumnDeps): GridColumnDef<Txn>[] {
    const t = LEDGER_TEXT[lang];
    const fmt = moneyFormats(lang);
    const monthText = memoizedFormatter<string, string>((key) => {
        const [y, m] = key.split("-").map(Number);
        return new Intl.DateTimeFormat(t.tag, { month: "long", year: "numeric" }).format(
            new Date(y, m - 1, 1),
        );
    });
    return [
        dateColumn<Txn>("date", { header: t.date, size: 150, locale: t.tag }),
        textColumn<Txn>("month", {
            header: t.month,
            size: 140,
            cell: (info) => monthText(info.getValue() as string),
        }),
        textColumn<Txn>("account", {
            header: t.account,
            size: 140,
            cell: (info) => accountName(lang, info.getValue() as string),
        }),
        textColumn<Txn>("payee", {
            header: t.payee,
            size: 230,
            cell: (info) => {
                const txn = info.row.original;
                if (info.row.getIsGrouped()) return null;
                if (txn.parentId) return <span className="ledger-part">{t.split}</span>;
                return (
                    <span className="ledger-payee">
                        <span className="ledger-payee-text">{txn.payee}</span>
                        {txn.recurring && (
                            <RepeatIcon
                                className="ledger-recurring"
                                fontSize="inherit"
                                titleAccess={t.recurring}
                                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a shape with a spoken name, not a picture
                                role="img"
                                aria-label={t.recurring}
                            />
                        )}
                    </span>
                );
            },
        }),
        textColumn<Txn>("category", {
            header: t.category,
            size: 150,
            cell: (info) => categoryName(lang, info.getValue() as string),
            meta: {
                editable: (txn: Txn) => !txn.splits?.length,
                editorOptions: CATEGORIES,
                getOptionLabel: (c: string) => categoryName(lang, c),
            },
        }),
        numberColumn<Txn>("amount", {
            header: t.amount,
            size: 140,
            cell: (info) => {
                const txn = info.row.original;
                if (info.row.getIsGrouped()) return null;
                return (
                    <span className={txn.amount < 0 ? "ledger-out" : "ledger-in"}>
                        {fmt[txn.currency](txn.amount)}
                    </span>
                );
            },
            meta: {
                editable: (txn: Txn) => !!txn.parentId,
                validate: (value: unknown, txn: Txn) => {
                    const parent = parentOf(txn);
                    if (typeof value !== "number" || !parent) return undefined;
                    if (value !== 0 && Math.sign(value) !== Math.sign(parent.amount))
                        return parent.amount < 0 ? t.needOut : t.needIn;
                    if (Math.abs(value) > Math.abs(parent.amount))
                        return \`\${t.needAtMost} \${fmt[parent.currency](Math.abs(parent.amount))}\`;
                    return undefined;
                },
            },
        }),
        numberColumn<Txn>("base", {
            header: t.inCzk,
            size: 170,
            locale: t.tag,
            format: { style: "currency", currency: "CZK" },
            aggregationFn: "sum",
            meta: { footer: "sum" },
        }),
        numberColumn<Txn>("balance", {
            header: t.balance,
            size: 150,
            enableGrouping: false,
            cell: (info) => {
                const txn = info.row.original;
                if (info.row.getIsGrouped() || txn.balance === undefined) return null;
                return fmt[txn.currency](txn.balance);
            },
        }),
        textColumn<Txn>((txn) => splitGap(txn), {
            id: "split",
            header: t.split,
            size: 150,
            enableGrouping: false,
            cell: (info) => {
                const txn = info.row.original;
                if (info.row.getIsGrouped() || !txn.splits?.length) return null;
                const gap = splitGap(txn);
                return gap === 0 ? (
                    <span className="ledger-split-ok">
                        {txn.splits.length} {t.parts}
                    </span>
                ) : (
                    <span className="ledger-split-off">
                        {t.offBy} {fmt[txn.currency](gap)}
                    </span>
                );
            },
        }),
        booleanColumn<Txn>("reconciled", {
            header: t.reconciled,
            size: 130,
            meta: { editable: (txn: Txn) => !txn.parentId },
        }),
        textColumn<Txn>("memo", { header: t.memo, size: 200, meta: { editable: true } }),
    ];
}
`;export{e as default};