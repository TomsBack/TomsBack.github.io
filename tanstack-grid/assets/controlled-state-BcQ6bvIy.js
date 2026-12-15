var e=`import { Box, MenuItem, TextField } from "@mui/material";
import { useEffect, useMemo, useState, type JSX } from "react";

import {
    type FilterResult,
    Grid,
    gridFilterFn,
    inSet,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";
import { peopleColumns } from "../../playground/peopleColumns";
import { Department, generatePeople, type Person } from "../../playground/peopleData";
import {
    departmentFilter,
    departmentsOf,
    PAGE_SIZES,
    readUrlState,
    writeUrlState,
    type UrlState,
} from "./urlState";

const people = generatePeople(1000);
const SHOWN = ["id", "firstName", "lastName", "department", "country", "salary", "hireDate"];
// Only Department filters, so every filter the grid can hold has a control and a URL key.
// Read-only: the URL holds the view, not the data.
const columns: GridColumnDef<Person>[] = SHOWN.map((id) => {
    const column = peopleColumns.find((c) => c.id === id)!;
    const meta = { ...column.meta, editable: false };
    return id === "department"
        ? { ...column, meta }
        : { ...column, meta, enableColumnFilter: false };
});

/** Rows the department filter keeps, through the grid's own filter function. */
const countMatching = (filters: GridState["columnFilters"]): number => {
    const filter = departmentFilter(filters);
    if (!filter) return people.length;
    let person = people[0];
    const access = { getValue: (id: string) => person[id as keyof Person] };
    let count = 0;
    for (person of people) if (gridFilterFn(access, "department", filter)) count++;
    return count;
};

const SORT_OPTIONS = [
    { value: "", label: "None" },
    { value: "id", label: "ID" },
    { value: "firstName", label: "First name" },
    { value: "lastName", label: "Last name" },
    { value: "department", label: "Department" },
    { value: "country", label: "Country" },
    { value: "salary", label: "Salary" },
    { value: "hireDate", label: "Hire date" },
];
const ORDERS = [
    { value: "asc", label: "Ascending" },
    { value: "desc", label: "Descending" },
] as const;
const DEPARTMENTS = Object.values(Department).sort();
const personId = (p: Person) => String(p.id);
const HEADER_ACTIONS = { filter: "inline" } as const;

export default function ControlledStateDemo(): JSX.Element {
    const [state, setState] = useState<UrlState>(() => readUrlState(globalThis.location.search));
    const { sorting, columnFilters, pagination } = state;
    const sort = sorting[0];
    const departments = departmentsOf(columnFilters);
    const hasDepartmentFilter = departmentFilter(columnFilters) !== undefined;

    // A page past the last one (typed, or from the URL) shows the last page instead.
    const matching = useMemo(() => countMatching(columnFilters), [columnFilters]);
    const pageCount = Math.max(1, Math.ceil(matching / pagination.pageSize));
    const pageIndex = Math.min(pagination.pageIndex, pageCount - 1);
    const shownPagination = useMemo(
        () => ({ pageIndex, pageSize: pagination.pageSize }),
        [pageIndex, pagination.pageSize],
    );

    // Replace, not push: Back still leaves the demo instead of stepping through every click.
    useEffect(() => {
        const next = writeUrlState(globalThis.location.href, {
            sorting,
            columnFilters,
            pagination: shownPagination,
        });
        if (next !== globalThis.location.href)
            globalThis.history.replaceState(globalThis.history.state, "", next);
    }, [sorting, columnFilters, shownPagination]);

    const update =
        <K extends keyof UrlState>(key: K) =>
        (value: UrlState[K]) =>
            setState((s) => (s[key] === value ? s : { ...s, [key]: value }));
    const setSorting = update("sorting");
    const setFilters = update("columnFilters");
    // The URL lists checked departments, so an "all except" value is stored as the checked rest.
    const setColumnFilters = (filters: GridState["columnFilters"]) =>
        setFilters(
            filters.map((f) => {
                const excluded = (f.value as FilterResult | undefined)?.excluded;
                if (f.id !== "department" || !excluded) return f;
                const selected = new Set(DEPARTMENTS.filter((d) => !excluded.has(d)));
                return { id: f.id, value: { selected } };
            }),
        );
    const setPagination = update("pagination");

    return (
        <Box>
            <ControlBar>
                <TextField
                    select
                    size="small"
                    label="Sort by"
                    value={sort?.id ?? ""}
                    onChange={(e) =>
                        setSorting(
                            e.target.value
                                ? [{ id: e.target.value, desc: sort?.desc ?? false }]
                                : [],
                        )
                    }
                    sx={{ minWidth: 150 }}
                >
                    {SORT_OPTIONS.map((o) => (
                        <MenuItem key={o.value} value={o.value}>
                            {o.label}
                        </MenuItem>
                    ))}
                </TextField>
                <Choices
                    label="Order"
                    value={sort?.desc ? "desc" : "asc"}
                    options={ORDERS}
                    disabled={!sort}
                    onChange={(order) =>
                        sort &&
                        setSorting([{ id: sort.id, desc: order === "desc" }, ...sorting.slice(1)])
                    }
                />
                <TextField
                    select
                    size="small"
                    label="Departments"
                    value={departments ?? []}
                    slotProps={{
                        select: {
                            multiple: true,
                            renderValue: (v) =>
                                departments === null
                                    ? "Custom rule"
                                    : (v as string[]).length
                                      ? (v as string[]).join(", ")
                                      : hasDepartmentFilter
                                        ? "None"
                                        : "All",
                            displayEmpty: true,
                        },
                        inputLabel: { shrink: true },
                    }}
                    onChange={(e) => {
                        const picked = e.target.value as unknown as string[];
                        setColumnFilters(
                            picked.length ? [{ id: "department", value: inSet(picked) }] : [],
                        );
                    }}
                    sx={{ minWidth: 200 }}
                >
                    {DEPARTMENTS.map((d) => (
                        <MenuItem key={d} value={d}>
                            {d}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    type="number"
                    size="small"
                    label="Page"
                    value={pageIndex + 1}
                    onChange={(e) => {
                        const page = Number(e.target.value);
                        if (Number.isInteger(page) && page >= 1)
                            setPagination({
                                ...pagination,
                                pageIndex: Math.min(page, pageCount) - 1,
                            });
                    }}
                    slotProps={{ htmlInput: { min: 1, max: pageCount } }}
                    sx={{ width: 100 }}
                />
            </ControlBar>
            <Grid
                data={people}
                columns={columns}
                getRowId={personId}
                sorting={sorting}
                onSortingChange={setSorting}
                columnFilters={columnFilters}
                onColumnFiltersChange={setColumnFilters}
                pagination={shownPagination}
                onPaginationChange={setPagination}
                rowsPerPageOptions={PAGE_SIZES}
                headerActions={HEADER_ACTIONS}
                height={520}
            />
        </Box>
    );
}
`;export{e as default};