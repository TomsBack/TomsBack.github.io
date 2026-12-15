var e=`import { FormControlLabel, Switch } from "@mui/material";
import { useState } from "react";

import Grid, {
    dateColumn,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridState,
    type HeaderActionPlacement,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";

const PLACEMENTS: readonly { value: HeaderActionPlacement; label: string }[] = [
    { value: "inline", label: "Header" },
    { value: "menu", label: "Column menu" },
];
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const rows = makeEmployees(500);
const WAITS = [
    { value: 300, label: "300 ms" },
    { value: 1000, label: "1 s" },
];

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 70, locale: "en-US", enableColumnFilter: false }),
    textColumn("name", { size: 160 }),
    textColumn("department", { size: 150, meta: { headerFilter: "values" } }),
    textColumn("country", { size: 120 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
    numberColumn("rating", { size: 100, locale: "en-US", format: { minimumFractionDigits: 1 } }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

export default function FilteringDemo() {
    const [placement, setPlacement] = useState<HeaderActionPlacement>("inline");
    const [filters, setFilters] = useState(true);
    const [filterRow, setFilterRow] = useState(false);
    const [wait, setWait] = useState(300);
    // Controlled, so the switch's remount keeps sort and page.
    const [sorting, setSorting] = useState<GridState["sorting"]>([]);
    const [pagination, setPagination] = useState<GridState["pagination"]>({
        pageIndex: 0,
        pageSize: 25,
    });
    return (
        <>
            <ControlBar>
                <Choices
                    label="Filter button"
                    value={placement}
                    options={PLACEMENTS}
                    onChange={setPlacement}
                />
                <FormControlLabel
                    control={<Switch checked={filters} onChange={(_, on) => setFilters(on)} />}
                    label="Column filters"
                />
                <FormControlLabel
                    control={<Switch checked={filterRow} onChange={(_, on) => setFilterRow(on)} />}
                    label="Filter row"
                />
                <Choices label="Filter row wait" value={wait} options={WAITS} onChange={setWait} />
            </ControlBar>
            <Grid
                // Features are fixed when the table is built, so a switch remounts the grid.
                key={String(filters)}
                data={rows}
                columns={columns}
                getRowId={employeeId}
                features={{ columnFilters: filters, headerFilters: filterRow, quickFilter: true }}
                quickFilterLogicOperator="and"
                sorting={sorting}
                onSortingChange={setSorting}
                pagination={pagination}
                onPaginationChange={setPagination}
                headerActions={{ filter: placement }}
                filterDebounceMs={wait}
                height={520}
            />
        </>
    );
}
`;export{e as default};