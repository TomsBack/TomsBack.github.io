var e=`import { inSet, type FilterResult, type GridState, type GroupRule } from "../../../index";

export interface UrlState {
    sorting: GridState["sorting"];
    columnFilters: GridState["columnFilters"];
    pagination: GridState["pagination"];
}

export const PAGE_SIZES = [10, 25, 50];
// An empty department list is a filter that keeps no rows, not "no filter".
const NONE = "-";

const readSorting = (raw: string | null): GridState["sorting"] =>
    (raw ?? "")
        .split(",")
        .filter(Boolean)
        .map((entry) => {
            const [id, direction] = entry.split(".");
            return { id, desc: direction === "desc" };
        });

const readRules = (raw: string | null): GroupRule | null => {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as GroupRule;
    } catch {
        return null;
    }
};

/**
 * \`?sort=salary.desc,lastName.asc&dept=Sales,HR&page=2&pageSize=25\`, or \`deptRules=<json>\` for a
 * custom department rule. Anything missing or invalid is the default.
 */
export function readUrlState(search: string): UrlState {
    const params = new URLSearchParams(search);
    const dept = params.get("dept");
    const rules = readRules(params.get("deptRules"));
    const page = Number(params.get("page"));
    const pageSize = Number(params.get("pageSize"));
    const filter: FilterResult | null = rules
        ? { rules }
        : dept === null
          ? null
          : inSet(dept === NONE ? [] : dept.split(","));
    return {
        sorting: readSorting(params.get("sort")),
        columnFilters: filter ? [{ id: "department", value: filter }] : [],
        pagination: {
            pageIndex: Number.isInteger(page) && page > 1 ? page - 1 : 0,
            pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : 10,
        },
    };
}

export const departmentFilter = (filters: GridState["columnFilters"]): FilterResult | undefined =>
    filters.find((f) => f.id === "department")?.value as FilterResult | undefined;

/** The checked departments, or null when the filter is a custom rule. */
export const departmentsOf = (filters: GridState["columnFilters"]): string[] | null => {
    const value = departmentFilter(filters);
    if (value?.rules) return null;
    return value?.selected ? [...value.selected].sort() : [];
};

/** The same URL with this state written over its own keys; other keys (like \`demo\`) stay. */
export function writeUrlState(href: string, state: UrlState): string {
    const url = new URL(href);
    const set = (key: string, value: string | null) =>
        value === null ? url.searchParams.delete(key) : url.searchParams.set(key, value);
    const filter = departmentFilter(state.columnFilters);
    const sort = state.sorting.map((s) => \`\${s.id}.\${s.desc ? "desc" : "asc"}\`).join(",");
    set("sort", sort || null);
    set("deptRules", filter?.rules ? JSON.stringify(filter.rules) : null);
    set(
        "dept",
        filter?.rules || !filter?.selected
            ? null
            : filter.selected.size === 0
              ? NONE
              : [...filter.selected].sort().join(","),
    );
    set("page", state.pagination.pageIndex > 0 ? String(state.pagination.pageIndex + 1) : null);
    set("pageSize", state.pagination.pageSize !== 10 ? String(state.pagination.pageSize) : null);
    return url.toString();
}
`;export{e as default};