var e=`import { FormControlLabel, GlobalStyles, Switch } from "@mui/material";
import { useMemo, useState } from "react";

import Grid, {
    colorScale,
    dataBar,
    numberColumn,
    textColumn,
    valueRange,
    type ConditionalFormatRule,
    type GridCellParams,
    type GridColumnDef,
    type GridRowClassRules,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";

interface Rep {
    id: number;
    name: string;
    region: string;
    target: number;
    sales: number;
    attainment: number;
    margin: number;
    change: number;
}

const FIRST = ["Ava", "Ben", "Cleo", "Dan", "Eve", "Finn", "Gia", "Hugo", "Ivy", "Jon", "Kai"];
const LAST = ["Stone", "Park", "Rivera", "Nakamura", "Okafor", "Silva", "Novak", "Haas"];
const REGIONS = ["North", "South", "East", "West", "Central"];

// mulberry32: the same reps on every load.
const seeded = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const makeReps = (count: number): Rep[] => {
    const random = seeded(5);
    return Array.from({ length: count }, (_, i) => {
        const target = 50_000 + Math.round(random() * 20) * 5_000;
        const sales = Math.round(target * (0.55 + random() * 0.75));
        return {
            id: i + 1,
            name: \`\${FIRST[i % FIRST.length]} \${LAST[Math.floor(i / FIRST.length) % LAST.length]}\`,
            region: REGIONS[Math.floor(random() * REGIONS.length)],
            target,
            sales,
            attainment: sales / target,
            margin: Math.round((random() * 0.4 - 0.05) * 1000) / 1000,
            change: Math.round((random() * 40 - 20) * 10) / 10,
        };
    });
};

const rows = makeReps(5_000);
const usd = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
const percent = { style: "percent", maximumFractionDigits: 1 } as const;

const columns: GridColumnDef<Rep>[] = [
    textColumn("name", { size: 160 }),
    textColumn("region", { size: 110 }),
    numberColumn("target", { size: 120, locale: "en-US", format: usd }),
    numberColumn("sales", { size: 160, locale: "en-US", format: usd }),
    numberColumn("attainment", { size: 120, locale: "en-US", format: percent }),
    numberColumn("margin", { size: 110, locale: "en-US", format: percent }),
    numberColumn("change", {
        header: "Change",
        size: 110,
        locale: "en-US",
        format: { signDisplay: "exceptZero", maximumFractionDigits: 1 },
        meta: {
            // A class per test: styled once below, so cells allocate nothing.
            cellClassRules: {
                "cf-up": (p: GridCellParams<Rep>) => (p.value as number) >= 10,
                "cf-down": (p: GridCellParams<Rep>) => (p.value as number) <= -10,
            },
        },
    }),
];

const STYLES = {
    ".cf-up": { color: "var(--tg-success)", fontWeight: 600 },
    ".cf-down": { color: "var(--tg-error)", fontWeight: 600 },
    ".cf-row-top > td": { fontWeight: 600 },
};

// A module constant: the rows render again only when the switch changes.
const TOP_ROWS: GridRowClassRules<Rep> = { "cf-row-top": (row) => row.original.attainment >= 1.2 };

const THRESHOLDS = [
    { value: 0.8, label: "80%" },
    { value: 0.9, label: "90%" },
    { value: 1, label: "100%" },
] as const;

type Rule = "scale" | "bars" | "margin" | "missed" | "top";
const SWITCHES: readonly [Rule, string][] = [
    ["scale", "Color scale"],
    ["bars", "Data bars"],
    ["margin", "Low margin"],
    ["missed", "Below target"],
    ["top", "Top rows"],
];

const SCALE = colorScale({ min: 0.6, max: 1.3, colors: ["error", "warning", "success"] });
const BARS = dataBar({ min: 0, max: 120_000 });
const LOW_MARGIN = { backgroundColor: "color-mix(in srgb, var(--tg-error) 18%, transparent)" };

const repId = (rep: Rep) => String(rep.id);

export default function ConditionalFormattingDemo() {
    const [on, setOn] = useState<Record<Rule, boolean>>({
        scale: true,
        bars: true,
        margin: true,
        missed: false,
        top: true,
    });
    const [threshold, setThreshold] = useState<number>(0.9);
    // A new array only when a switch or the threshold changes: the rules compile once.
    const formats = useMemo<ConditionalFormatRule<Rep>[]>(() => {
        const list: ConditionalFormatRule<Rep>[] = [];
        if (on.scale) list.push({ columns: ["attainment"], style: SCALE });
        if (on.bars) list.push({ columns: ["sales"], style: BARS });
        if (on.margin)
            list.push({ columns: ["margin"], when: valueRange({ max: 0.05 }), style: LOW_MARGIN });
        if (on.missed)
            list.push({
                columns: ["name", "sales"],
                when: (_, row) => row.attainment < threshold,
                style: { textDecoration: "underline wavy var(--tg-error)" },
            });
        return list;
    }, [on, threshold]);
    return (
        <>
            <GlobalStyles styles={STYLES} />
            <ControlBar>
                {SWITCHES.map(([rule, label]) => (
                    <FormControlLabel
                        key={rule}
                        label={label}
                        control={
                            <Switch
                                checked={on[rule]}
                                onChange={(_, value) => setOn((s) => ({ ...s, [rule]: value }))}
                            />
                        }
                    />
                ))}
                <Choices
                    label="Target"
                    value={threshold}
                    options={THRESHOLDS}
                    onChange={setThreshold}
                    disabled={!on.missed}
                />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={repId}
                conditionalFormatting={formats}
                rowClassRules={on.top ? TOP_ROWS : undefined}
                initialSorting={[{ id: "attainment", desc: false }]}
                initialPageSize={25}
                height={520}
            />
        </>
    );
}
`;export{e as default};