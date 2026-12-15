var e=`import { Button, Chip, Stack, Typography } from "@mui/material";
import { useState } from "react";

import Grid, {
    anyOf,
    between,
    dateColumn,
    equals,
    greaterThan,
    greaterThanOrEqual,
    inPeriod,
    inSet,
    lessThan,
    matchRules,
    numberColumn,
    startsWith,
    textColumn,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { ControlBar } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";
import { describeFilter } from "./describeFilter";

type Filters = GridState["columnFilters"];

const rows = makeEmployees(500);

const columns: GridColumnDef<Employee>[] = [
    textColumn("name", { size: 160 }),
    textColumn("department", { size: 150 }),
    textColumn("country", { size: 120 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
    numberColumn("rating", { size: 100, locale: "en-US", format: { minimumFractionDigits: 1 } }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

const HEADERS: Record<string, string> = Object.fromEntries(
    columns.map((c) => [c.id, String(c.header)]),
);

const PRESETS: { label: string; filter: Filters[number] }[] = [
    {
        label: "Sales and Support",
        filter: { id: "department", value: inSet(["Sales", "Support"]) },
    },
    {
        label: "Salary 80k to 120k",
        filter: { id: "salary", value: matchRules(between("salary", 80_000, 120_000)) },
    },
    {
        label: "Name starts with A",
        filter: { id: "name", value: matchRules(startsWith("name", "a")) },
    },
    {
        label: "Started 2020 or later",
        filter: {
            id: "startDate",
            value: matchRules(greaterThanOrEqual("startDate", new Date(2020, 0, 1))),
        },
    },
    {
        label: "Rating under 2 or over 4.5",
        filter: {
            id: "rating",
            value: matchRules(anyOf(lessThan("rating", 2), greaterThan("rating", 4.5))),
        },
    },
    {
        // Rules across columns sit on the first column they name.
        label: "Sales or rating over 4.5",
        filter: {
            id: "department",
            value: matchRules(anyOf(equals("department", "Sales"), greaterThan("rating", 4.5))),
        },
    },
    {
        // Kept by name: the range moves with the clock.
        label: "Started in the last 3,000 days",
        filter: { id: "startDate", value: matchRules(inPeriod("startDate", "lastNDays", 3000)) },
    },
    {
        label: "S names in Sales or Support",
        filter: {
            id: "department",
            value: { ...inSet(["Sales", "Support"]), ...matchRules(startsWith("name", "s")) },
        },
    },
];

export default function FiltersInCodeDemo() {
    const [filters, setFilters] = useState<Filters>([]);
    const apply = (filter: Filters[number]) =>
        setFilters((all) => [...all.filter((f) => f.id !== filter.id), filter]);
    const remove = (id: string) => setFilters((all) => all.filter((f) => f.id !== id));

    return (
        <>
            <ControlBar>
                <Typography variant="body2" color="text.secondary">
                    Presets
                </Typography>
                {PRESETS.map((preset) => (
                    <Button
                        key={preset.label}
                        size="small"
                        variant="outlined"
                        onClick={() => apply(preset.filter)}
                    >
                        {preset.label}
                    </Button>
                ))}
                <Button size="small" disabled={filters.length === 0} onClick={() => setFilters([])}>
                    Clear all
                </Button>
            </ControlBar>
            <Stack
                component="ul"
                aria-label="Active filters"
                direction="row"
                useFlexGap
                sx={{ flexWrap: "wrap", gap: 1, minHeight: 32, mb: 1.5, p: 0, listStyle: "none" }}
            >
                {filters.map((f) => (
                    <li key={f.id}>
                        <Chip
                            label={\`\${HEADERS[f.id] ?? f.id}: \${describeFilter(f.value, f.id)}\`}
                            onDelete={() => remove(f.id)}
                            color="primary"
                            variant="outlined"
                        />
                    </li>
                ))}
            </Stack>
            <Grid
                data={rows}
                columns={columns}
                getRowId={employeeId}
                columnFilters={filters}
                onColumnFiltersChange={setFilters}
                headerActions={{ filter: "inline" }}
                features={{ quickFilter: true }}
                initialPageSize={25}
                height={480}
            />
        </>
    );
}
`;export{e as default};