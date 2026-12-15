var e=`import { Box, FormControlLabel, Switch } from "@mui/material";
import { useMemo, useState, type JSX } from "react";

import { Grid, numberColumn, textColumn, type GridColumnDef, type GridState } from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";
import { rowsParam } from "../../data/d3-random";

interface WideRow {
    id: number;
}

const ROW_COUNT = rowsParam(250_000);
// Rows hold only an id; every other cell is computed from it by a pure accessor.
let cachedRows: WideRow[] | undefined;
// Built on the first visit, not at module load, and kept for later visits.
const wideRows = (): WideRow[] =>
    (cachedRows ??= Array.from({ length: ROW_COUNT }, (_, i) => ({ id: i + 1 })));

const cellValue = (id: number, column: number) => ((id * 7919 + column * 104_729) % 10_000) / 10;
const NAMES = ["Atlas", "Borealis", "Cobalt", "Delta", "Ember", "Fjord", "Garnet", "Helix"];

const buildColumns = (count: number): GridColumnDef<WideRow>[] => {
    const value: GridColumnDef<WideRow>[] = [];
    // \`count\` includes the three fixed columns.
    for (let c = 1; c <= count - 3; c++) {
        value.push(
            numberColumn<WideRow>((r) => cellValue(r.id, c), {
                id: \`c\${c}\`,
                header: \`Metric \${c}\`,
                size: 110,
                format: { maximumFractionDigits: 1 },
            }),
        );
    }
    return [
        numberColumn<WideRow>("id", { header: "ID", size: 90 }),
        textColumn<WideRow>((r) => \`\${NAMES[r.id % NAMES.length]} \${r.id}\`, {
            id: "name",
            header: "Name",
            size: 140,
        }),
        ...value,
        numberColumn<WideRow>((r) => cellValue(r.id, 0) * 3, {
            id: "score",
            header: "Score",
            size: 100,
            format: { maximumFractionDigits: 1 },
        }),
    ];
};

const COLUMN_COUNTS = [
    { value: 100, label: "100" },
    { value: 1000, label: "1,000" },
] as const;

type ColumnPinning = NonNullable<GridState["columnPinning"]>;
const PINNED: ColumnPinning = { start: ["id", "name"], end: ["score"] };
const UNPINNED: ColumnPinning = { start: [], end: [] };
const rowId = (r: WideRow) => String(r.id);
const PAGE_SIZES = [100, 1000, { label: "All", value: ROW_COUNT }];

export default function WideDemo(): JSX.Element {
    const [rows] = useState(wideRows);
    const [columnCount, setColumnCount] = useState<number>(1000);
    const [pinning, setPinning] = useState<ColumnPinning>(PINNED);
    const [profiles, setProfiles] = useState(false);
    const pinned = pinning.start.length + pinning.end.length > 0;
    const columns = useMemo(() => buildColumns(columnCount), [columnCount]);

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Columns"
                    value={columnCount}
                    options={COLUMN_COUNTS}
                    onChange={setColumnCount}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={pinned}
                            onChange={(_, on) => setPinning(on ? PINNED : UNPINNED)}
                        />
                    }
                    label="Pinned columns"
                />
                <FormControlLabel
                    control={<Switch checked={profiles} onChange={(_, on) => setProfiles(on)} />}
                    label="Column profiles"
                />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={rowId}
                columnPinning={pinning}
                onColumnPinningChange={setPinning}
                initialPageSize={ROW_COUNT}
                rowsPerPageOptions={PAGE_SIZES}
                columnProfiles={profiles}
                height={560}
            />
        </Box>
    );
}
`;export{e as default};