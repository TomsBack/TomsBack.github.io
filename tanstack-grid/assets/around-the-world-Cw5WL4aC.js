var e=`import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import { Autocomplete, Box, Paper, Stack, TextField, Typography } from "@mui/material";
import { ThemeProvider, type Theme } from "@mui/material/styles";
import { useMemo, useState, type JSX, type ReactNode } from "react";
import rtlPlugin from "stylis-plugin-rtl";

import Grid, { dateColumn, numberColumn, textColumn, type GridColumnDef } from "../../../index";
import { pick, seededRandom } from "../../data/d3-random";
import { ControlBar, ValueRow } from "../../shell/controls";
import { WORLD_LANGUAGES, type WorldLanguage } from "./languages.generated";

interface Product {
    id: number;
    product: string;
    category: string;
    /** In US dollars; each language shows its own currency. */
    priceUsd: number;
    stock: number;
    rating: number;
    discount: number;
    released: Date;
    delivery: Date;
}

// Demo rates per US dollar, fixed so the numbers stay the same on every visit.
const CURRENCY: Record<string, [code: string, perUsd: number]> = {
    US: ["USD", 1],
    CZ: ["CZK", 23.4],
    DE: ["EUR", 0.92],
    FR: ["EUR", 0.92],
    ES: ["EUR", 0.92],
    IT: ["EUR", 0.92],
    NL: ["EUR", 0.92],
    SK: ["EUR", 0.92],
    FI: ["EUR", 0.92],
    GR: ["EUR", 0.92],
    HR: ["EUR", 0.92],
    PT: ["EUR", 0.92],
    BG: ["EUR", 0.92],
    PL: ["PLN", 3.98],
    BR: ["BRL", 5.4],
    JP: ["JPY", 151],
    CN: ["CNY", 7.2],
    KR: ["KRW", 1360],
    RU: ["RUB", 92],
    TR: ["TRY", 34],
    BY: ["BYN", 3.3],
    UA: ["UAH", 41],
    KZ: ["KZT", 480],
    MK: ["MKD", 57],
    RO: ["RON", 4.6],
    DK: ["DKK", 6.9],
    SE: ["SEK", 10.6],
    IS: ["ISK", 138],
    NO: ["NOK", 10.8],
    HU: ["HUF", 362],
    ID: ["IDR", 16_100],
    VN: ["VND", 25_400],
    TH: ["THB", 35.8],
    HK: ["HKD", 7.8],
    TW: ["TWD", 32.4],
    BD: ["BDT", 118],
    IR: ["IRR", 42_000],
    IL: ["ILS", 3.7],
    PK: ["PKR", 278],
};
const currencyOf = (tag: string): [string, number] =>
    CURRENCY[new Intl.Locale(tag).region ?? "US"] ?? CURRENCY.US;

const PRODUCTS = [
    ["Trail backpack", "Outdoor"],
    ["Rain jacket", "Outdoor"],
    ["Camping stove", "Outdoor"],
    ["Wireless earbuds", "Audio"],
    ["Studio headphones", "Audio"],
    ["Smart speaker", "Audio"],
    ["E-reader", "Devices"],
    ["Fitness watch", "Devices"],
    ["Tablet stand", "Devices"],
    ["Pour-over kettle", "Kitchen"],
    ["Chef's knife", "Kitchen"],
    ["Cast iron pan", "Kitchen"],
] as const;

const DAY = 86_400_000;
const products: Product[] = (() => {
    const random = seededRandom(42);
    const start = Date.UTC(2023, 0, 1);
    return Array.from({ length: 480 }, (_, i) => {
        const [product, category] = pick(random, PRODUCTS);
        return {
            id: i + 1,
            product: \`\${product} \${String.fromCharCode(65 + (i % 26))}\${Math.floor(i / 26) + 1}\`,
            category,
            priceUsd: Math.round((15 + random() * 400) * 100) / 100,
            stock: Math.floor(random() * 5_000),
            rating: Math.round((2.5 + random() * 2.5) * 10) / 10,
            discount: Math.round(random() * 40) / 100,
            released: new Date(start + Math.floor(random() * 1_000) * DAY),
            delivery: new Date(Date.UTC(2026, 11, 14) + Math.floor(random() * 21) * DAY),
        };
    });
})();

/** Columns in the language's formats: its currency at a demo rate, its digits and its calendar. */
const columnsFor = (tag: string): GridColumnDef<Product>[] => {
    const [currency, rate] = currencyOf(tag);
    return [
        textColumn<Product>("product", { header: "Product", size: 200 }),
        textColumn<Product>("category", { header: "Category", size: 120 }),
        numberColumn<Product>((p) => p.priceUsd * rate, {
            id: "price",
            header: \`Price (\${currency})\`,
            size: 150,
            locale: tag,
            format: { style: "currency", currency },
            meta: { footer: "avg" },
        }),
        numberColumn<Product>("stock", { header: "In stock", size: 110, meta: { footer: "sum" } }),
        numberColumn<Product>("rating", {
            header: "Rating",
            size: 90,
            format: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
        }),
        numberColumn<Product>("discount", {
            header: "Discount",
            size: 100,
            format: { style: "percent" },
        }),
        dateColumn<Product>("released", {
            header: "Released",
            size: 150,
            locale: tag,
            format: { dateStyle: "medium", timeZone: "UTC" },
        }),
        dateColumn<Product>("delivery", {
            header: "Delivery by",
            size: 200,
            locale: tag,
            format: { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" },
        }),
    ];
};

const rtlCache = createCache({ key: "worldrtl", stylisPlugins: [rtlPlugin] });
const rtlTheme = (outer: Theme): Theme => ({ ...outer, direction: "rtl" });

/** MUI's right-to-left setup around everything in the language: styles mirrored, layout flipped. */
function Direction({ rtl, children }: { rtl: boolean; children: ReactNode }): JSX.Element {
    if (!rtl) return <div dir="ltr">{children}</div>;
    return (
        <CacheProvider value={rtlCache}>
            <ThemeProvider theme={rtlTheme}>
                <div dir="rtl">{children}</div>
            </ThemeProvider>
        </CacheProvider>
    );
}

const SAMPLE_DATE = new Date(Date.UTC(2026, 11, 13, 12));
const productId = (p: Product) => String(p.id);
const FEATURES = { quickFilter: true } as const;

function Formats({ tag }: { tag: string }): JSX.Element {
    const [currency, rate] = currencyOf(tag);
    const date = new Intl.DateTimeFormat(tag, { dateStyle: "full", timeZone: "UTC" });
    const number = new Intl.NumberFormat(tag);
    const money = new Intl.NumberFormat(tag, { style: "currency", currency });
    const { calendar } = date.resolvedOptions();
    const { numberingSystem } = number.resolvedOptions();
    return (
        <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
                Formats for {tag}
            </Typography>
            <Stack useFlexGap sx={{ gap: 0.75 }}>
                <ValueRow label="Date" value={date.format(SAMPLE_DATE)} />
                <ValueRow label="Number" value={number.format(1234567.891)} />
                <ValueRow label="Price" value={money.format(1299 * rate)} />
                <ValueRow label="Calendar" value={calendar} />
                <ValueRow label="Digits" value={numberingSystem} />
            </Stack>
        </Paper>
    );
}

export default function AroundTheWorldDemo(): JSX.Element {
    const [language, setLanguage] = useState<WorldLanguage>(WORLD_LANGUAGES[0]);
    const { pack } = language;
    const columns = useMemo(() => columnsFor(pack.tag), [pack.tag]);
    const rtl = pack.dir === "rtl";
    return (
        <>
            <ControlBar>
                <Autocomplete
                    sx={{ width: 320 }}
                    disableClearable
                    options={WORLD_LANGUAGES}
                    value={language}
                    onChange={(_, next) => setLanguage(next)}
                    getOptionLabel={(l) =>
                        l.name === l.english ? l.name : \`\${l.name} (\${l.english})\`
                    }
                    isOptionEqualToValue={(a, b) => a.code === b.code}
                    renderInput={(params) => (
                        <TextField {...params} label="Language" size="small" />
                    )}
                />
                <ValueRow label="Languages" value={WORLD_LANGUAGES.length} />
                <ValueRow label="Direction" value={rtl ? "Right to left" : "Left to right"} />
            </ControlBar>
            <Direction rtl={rtl}>
                <Stack direction={{ xs: "column", lg: "row" }} useFlexGap sx={{ gap: 2 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Grid
                            data={products}
                            columns={columns}
                            getRowId={productId}
                            locale={pack}
                            features={FEATURES}
                            initialPageSize={25}
                            height={560}
                        />
                    </Box>
                    <Box sx={{ width: { lg: 300 } }}>
                        <Formats tag={pack.tag} />
                    </Box>
                </Stack>
            </Direction>
        </>
    );
}
`;export{e as default};