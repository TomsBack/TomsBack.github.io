var e=`import { FormControlLabel, Switch } from "@mui/material";
import { useMemo, useState } from "react";

import Grid, { numberColumn, textColumn, type GridColumnDef } from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";
import { bookId, makeBooks, type Book } from "./books";

const SIZES = [
    { value: 2_000, label: "2,000" },
    { value: 200_000, label: "200,000" },
] as const;

const columns: GridColumnDef<Book>[] = [
    numberColumn("id", { header: "ID", size: 90, locale: "en-US" }),
    textColumn("title", { size: 240 }),
    textColumn("author", { size: 200 }),
    textColumn("publisher", { size: 130 }),
    textColumn("city", { size: 120 }),
    numberColumn("year", { size: 90, locale: "en-US", format: { useGrouping: false } }),
    numberColumn("copies", { size: 100, locale: "en-US" }),
];

export default function FindDemo() {
    const [size, setSize] = useState<number>(200_000);
    const [paged, setPaged] = useState(false);
    const rows = useMemo(() => makeBooks(size), [size]);
    return (
        <>
            <ControlBar>
                <Choices label="Books" value={size} options={SIZES} onChange={setSize} />
                <FormControlLabel
                    control={<Switch checked={paged} onChange={(_, on) => setPaged(on)} />}
                    label="Pages"
                />
            </ControlBar>
            <Grid
                // Pagination is fixed when the table is built, so the switch remounts the grid.
                key={String(paged)}
                data={rows}
                columns={columns}
                getRowId={bookId}
                features={{ pagination: paged }}
                initialPageSize={25}
                aria-label="Library catalog"
                height={520}
            />
        </>
    );
}
`;export{e as default};