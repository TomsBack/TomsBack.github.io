var e=`import { Button, FormControlLabel, Switch } from "@mui/material";
import { useState, type JSX } from "react";
import Grid, { numberColumn, textColumn, type GridState } from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";

const rows = makeEmployees(500);
const PAGE_SIZES = [10, 25, 100];
const PAGE_SIZE_CHOICES = PAGE_SIZES.map((size) => ({ value: size, label: String(size) }));

const columns = [
    numberColumn<Employee>("id", { header: "ID", size: 70 }),
    textColumn<Employee>("name"),
    textColumn<Employee>("department"),
    textColumn<Employee>("city"),
];

export default function PaginationDemo(): JSX.Element {
    const [enabled, setEnabled] = useState(true);
    const [fit, setFit] = useState(false);
    const [pagination, setPagination] = useState<GridState["pagination"]>({
        pageIndex: 0,
        pageSize: 10,
    });
    const pageCount = Math.ceil(rows.length / pagination.pageSize);
    const goTo = (pageIndex: number) =>
        setPagination((p) => ({
            ...p,
            pageIndex: Math.min(Math.max(0, pageIndex), pageCount - 1),
        }));

    return (
        <>
            <ControlBar>
                <FormControlLabel
                    control={<Switch checked={enabled} onChange={(_, on) => setEnabled(on)} />}
                    label="Pagination"
                />
                <FormControlLabel
                    control={<Switch checked={fit} onChange={(_, on) => setFit(on)} />}
                    label="Fit page to height"
                    disabled={!enabled}
                />
                <Choices
                    label="Page size"
                    value={pagination.pageSize}
                    options={PAGE_SIZE_CHOICES}
                    disabled={!enabled || fit}
                    onChange={(size) => setPagination({ pageIndex: 0, pageSize: size })}
                />
                <Button
                    size="small"
                    variant="outlined"
                    disabled={!enabled || pagination.pageIndex === 0}
                    onClick={() => goTo(pagination.pageIndex - 1)}
                >
                    Previous
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={!enabled || pagination.pageIndex >= pageCount - 1}
                    onClick={() => goTo(pagination.pageIndex + 1)}
                >
                    Next
                </Button>
                <ValueRow
                    label="Page"
                    value={enabled ? \`\${pagination.pageIndex + 1} of \${pageCount}\` : "Off"}
                />
            </ControlBar>
            <Grid
                // The pagination feature is read once, so switching it builds a new grid.
                key={String(enabled)}
                data={rows}
                columns={columns}
                height={440}
                // No filters or grouping: the outside page count reads the fixed 500 rows.
                features={{
                    pagination: enabled,
                    columnFilters: false,
                    grouping: false,
                    groupingZone: false,
                }}
                rowsPerPageOptions={PAGE_SIZES}
                autoPageSize={fit}
                pagination={pagination}
                onPaginationChange={setPagination}
            />
        </>
    );
}
`;export{e as default};