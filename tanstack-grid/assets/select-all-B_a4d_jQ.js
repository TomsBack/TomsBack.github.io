var e=`import { Button } from "@mui/material";
import { useMemo, useRef, useState } from "react";

import Grid, {
    numberColumn,
    textColumn,
    type DataSource,
    type DataSourceRequest,
    type GridApi,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const ALL = makeEmployees(10_000);

const columns: GridColumnDef<Employee>[] = [
    numberColumn<Employee>("id", { header: "ID", size: 90, format: { useGrouping: false } }),
    textColumn<Employee>("name", { size: 180 }),
    textColumn<Employee>("department", { size: 150 }),
    textColumn<Employee>("country", { size: 120 }),
    numberColumn<Employee>("salary", { format: { style: "currency", currency: "USD" } }),
];

/** The rows a request matches: the search box filters names, one column sorts. */
const query = ({ sorting, quickFilter }: Omit<DataSourceRequest, "pagination">) => {
    const search = quickFilter?.toLowerCase();
    let rows = search ? ALL.filter((r) => r.name.toLowerCase().includes(search)) : ALL;
    const sort = sorting[0];
    if (sort) {
        const key = sort.id as keyof Employee;
        const dir = sort.desc ? -1 : 1;
        rows = [...rows].sort((a, b) => (a[key] < b[key] ? -dir : a[key] > b[key] ? dir : 0));
    }
    return rows;
};

const wait = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const id = setTimeout(resolve, ms);
        signal?.addEventListener("abort", () => {
            clearTimeout(id);
            reject(new DOMException("Aborted", "AbortError"));
        });
    });

/** A paged source with 100 ms of latency, standing in for a server. */
const source: DataSource<Employee> = {
    async fetch(request, options) {
        await wait(100, options?.signal);
        const rows = query(request);
        const { pageIndex, pageSize } = request.pagination;
        return {
            rows: rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
            rowCount: rows.length,
        };
    },
    async fetchRowRange(start, end, request, options) {
        await wait(100, options?.signal);
        const rows = query(request);
        return { rows: rows.slice(start, end), rowCount: rows.length };
    },
    getRowId: employeeId,
};

const NO_SELECT_ALL: GridState["rowSelectionAll"] = { type: "include", ids: [] };

export default function SelectAllDemo() {
    const apiRef = useRef<GridApi<Employee>>(null);
    const [selectAll, setSelectAll] = useState(NO_SELECT_ALL);
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    const [fetched, setFetched] = useState<number | null>(null);
    const listed = useMemo(
        () => Object.keys(selection).filter((id) => selection[id]).length,
        [selection],
    );

    return (
        <>
            <ControlBar>
                <ValueRow
                    label="Mode"
                    value={selectAll.type === "exclude" ? "All matching" : "Rows"}
                />
                <ValueRow
                    label="Cleared"
                    value={selectAll.type === "exclude" ? selectAll.ids.length : "None"}
                />
                <ValueRow label="Loaded selected" value={listed} />
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() =>
                        apiRef.current?.fetchSelectedRows().then((rows) => setFetched(rows.length))
                    }
                >
                    Fetch selected
                </Button>
                <ValueRow label="Fetched" value={fetched ?? "None"} />
            </ControlBar>
            <Grid
                apiRef={apiRef}
                dataSource={source}
                columns={columns}
                initialPageSize={25}
                features={{ quickFilter: true }}
                onRowSelectionAllChange={setSelectAll}
                onRowSelectionChange={setSelection}
                height={520}
            />
        </>
    );
}
`;export{e as default};