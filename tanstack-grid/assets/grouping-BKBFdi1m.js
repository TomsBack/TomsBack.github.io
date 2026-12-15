var e=`import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useState } from "react";

import Grid, {
    dateColumn,
    numberColumn,
    textColumn,
    type GridAggregationPositionModel,
    type GridColumnDef,
    type GridGroupFilter,
    type GridShowValuesAs,
    type GridState,
} from "../../../index";
import { Choices, ControlBar, LabeledControl } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const rows = makeEmployees(300);

const columns: GridColumnDef<Employee>[] = [
    textColumn("name", { size: 170, meta: { footer: "count" } }),
    textColumn("department", { size: 150 }),
    textColumn("country", { size: 120 }),
    textColumn("status", { size: 110 }),
    numberColumn("salary", {
        size: 140,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
        aggregationFn: "sum",
        meta: { footer: "sum" },
    }),
    numberColumn("rating", {
        size: 110,
        locale: "en-US",
        format: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
        aggregationFn: "mean",
        aggregatedCell: (info) => (info.getValue() as number).toFixed(2),
        meta: { footer: "avg", footerFormat: (v) => v.toFixed(2) },
    }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

const GROUPINGS: Record<string, string[]> = {
    none: [],
    department: ["department"],
    "department-country": ["department", "country"],
    "start-year": ["startDate"],
};

type Totals = "row" | "footer";
const TOTALS: { value: Totals; label: string }[] = [
    { value: "row", label: "In group row" },
    { value: "footer", label: "Under group" },
];
const POSITIONS: Record<Totals, GridAggregationPositionModel> = {
    row: {},
    footer: { group: "footer" },
};

const SALARY_AS: { value: GridShowValuesAs; label: string }[] = [
    { value: "value", label: "Amount" },
    { value: "percentOfGrandTotal", label: "% of total" },
    { value: "rank", label: "Rank" },
];

// The median department payroll: "Larger payrolls" keeps the departments above it.
const payrolls = (() => {
    const sums = new Map<string, number>();
    for (const r of rows) sums.set(r.department, (sums.get(r.department) ?? 0) + r.salary);
    const sorted = [...sums.values()].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
})();
const LARGER: GridGroupFilter = {
    items: [{ field: "salary", aggregation: "sum", operator: ">=", value: payrolls }],
};
const GROUPS = [
    { value: "all", label: "All" },
    { value: "larger", label: "Larger payrolls" },
] as const;

const AGGREGATES = { salary: ["sum", "avg"], rating: "avg", name: "size" };
const DATE_PARTS = { startDate: "year" } as const;

type Labels = "inline" | "single" | "multiple";
const LABELS: { value: Labels; label: string }[] = [
    { value: "inline", label: "In place" },
    { value: "single", label: "Group column" },
    { value: "multiple", label: "Per level" },
];
// The group column shows each employee's name, so the name column can go.
const GROUP_COLUMN = { leafField: "name", size: 240 };

const groupingKey = (grouping: string[]) =>
    Object.keys(GROUPINGS).find((k) => GROUPINGS[k].join() === grouping.join()) ?? null;

const DEPTHS: Record<string, number> = { none: 0, outer: 1, all: -1 };

export default function GroupingDemo() {
    const [grouping, setGrouping] = useState<GridState["grouping"]>(["department"]);
    const [expanded, setExpanded] = useState<GridState["expanded"]>({});
    const [labels, setLabels] = useState<Labels>("inline");
    const [visibility, setVisibility] = useState<GridState["columnVisibility"]>({});
    const pickLabels = (next: Labels) => {
        setLabels(next);
        setVisibility((v) => ({ ...v, name: next === "inline" }));
    };
    const [depth, setDepth] = useState("none");
    const [totals, setTotals] = useState<Totals>("row");
    const [salaryAs, setSalaryAs] = useState<GridShowValuesAs>("value");
    const [groups, setGroups] = useState<"all" | "larger">("all");
    return (
        <>
            <ControlBar>
                <LabeledControl id="grouping-by" label="Group by">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            aria-labelledby={labelId}
                            value={groupingKey(grouping)}
                            onChange={(_, key: string | null) => key && setGrouping(GROUPINGS[key])}
                        >
                            <ToggleButton value="none">None</ToggleButton>
                            <ToggleButton value="department">Department</ToggleButton>
                            <ToggleButton value="department-country">
                                Department, country
                            </ToggleButton>
                            <ToggleButton value="start-year">Start year</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                <Choices label="Labels" value={labels} options={LABELS} onChange={pickLabels} />
                <Choices label="Totals" value={totals} options={TOTALS} onChange={setTotals} />
                <Choices
                    label="Salary as"
                    value={salaryAs}
                    options={SALARY_AS}
                    onChange={setSalaryAs}
                />
                <Choices label="Groups" value={groups} options={GROUPS} onChange={setGroups} />
                <LabeledControl id="grouping-open" label="Open groups">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            aria-labelledby={labelId}
                            value={depth}
                            onChange={(_, next: string | null) => {
                                if (!next) return;
                                // A new grid opens its groups to the new depth from the start.
                                setExpanded({});
                                setDepth(next);
                            }}
                        >
                            <ToggleButton value="none">Closed</ToggleButton>
                            <ToggleButton value="outer">Outer level</ToggleButton>
                            <ToggleButton value="all">All levels</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
            </ControlBar>
            <Grid
                key={depth}
                data={rows}
                defaultGroupingExpansionDepth={DEPTHS[depth]}
                columns={columns}
                getRowId={employeeId}
                grouping={grouping}
                onGroupingChange={setGrouping}
                expanded={expanded}
                onExpandedChange={setExpanded}
                groupRowsSticky
                animateRows
                rowGroupingColumnMode={labels === "inline" ? undefined : labels}
                groupingColDef={labels === "inline" ? undefined : GROUP_COLUMN}
                columnVisibility={visibility}
                onColumnVisibilityChange={setVisibility}
                features={{ pagination: false }}
                headerActions={{ group: "inline" }}
                initialAggregationModel={AGGREGATES}
                initialGroupingDateParts={DATE_PARTS}
                aggregationPosition={POSITIONS[totals]}
                showValuesAs={salaryAs === "value" ? undefined : { salary: salaryAs }}
                groupFilter={groups === "larger" ? LARGER : undefined}
                height={520}
            />
        </>
    );
}
`;export{e as default};