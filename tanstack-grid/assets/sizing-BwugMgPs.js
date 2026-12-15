var e=`import { FormControlLabel, Switch } from "@mui/material";
import { useMemo, useState, type JSX } from "react";
import Grid, { numberColumn, textColumn, type GridColumnDef } from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";
import { Choices, ControlBar } from "../../shell/controls";

const rows = makeEmployees(1000);
const px = (n: number) => ({ value: n, label: \`\${n} px\` });
const HEIGHTS = [300, 500].map(px);
// 0 leaves the row height to the density.
const ROW_HEIGHTS = [{ value: 0, label: "Auto" }, ...[32, 40, 56].map(px)];
const DENSITIES = [
    { value: "compact", label: "Compact" },
    { value: "standard", label: "Standard" },
    { value: "comfortable", label: "Comfortable" },
] as const;

type Density = (typeof DENSITIES)[number]["value"];

const WRAP = { whiteSpace: "normal", overflowWrap: "anywhere" } as const;

const buildColumns = (wrapNotes: boolean): GridColumnDef<Employee>[] => [
    numberColumn<Employee>("id", { header: "ID", size: 70 }),
    textColumn<Employee>("name"),
    textColumn<Employee>("role", { size: 200 }),
    textColumn<Employee>("notes", {
        size: 240,
        ...(wrapNotes && { cell: (info) => <span style={WRAP}>{String(info.getValue())}</span> }),
    }),
];

export default function SizingDemo(): JSX.Element {
    const [height, setHeight] = useState<number>(300);
    const [rowHeight, setRowHeight] = useState<number>(0);
    const [density, setDensity] = useState<Density>("standard");
    const [dynamic, setDynamic] = useState(false);
    const [allRows, setAllRows] = useState(false);
    const columns = useMemo(() => buildColumns(dynamic), [dynamic]);

    return (
        <>
            <ControlBar>
                <Choices label="Height" value={height} options={HEIGHTS} onChange={setHeight} />
                <Choices
                    label="Row height"
                    value={rowHeight}
                    options={ROW_HEIGHTS}
                    disabled={dynamic}
                    onChange={setRowHeight}
                />
                <Choices
                    label="Density"
                    value={density}
                    options={DENSITIES}
                    onChange={setDensity}
                />
                <FormControlLabel
                    control={<Switch checked={dynamic} onChange={(_, on) => setDynamic(on)} />}
                    label="Dynamic row height"
                />
                <FormControlLabel
                    control={<Switch checked={allRows} onChange={(_, on) => setAllRows(on)} />}
                    label="Render all rows"
                />
            </ControlBar>
            <Grid
                // Row virtualization measures differently with dynamic heights: a new grid per mode.
                key={String(dynamic)}
                data={rows}
                columns={columns}
                height={height}
                rowHeight={rowHeight || undefined}
                density={density}
                onDensityChange={setDensity}
                dynamicRowHeight={dynamic}
                disableVirtualization={allRows}
                features={{ pagination: false }}
            />
        </>
    );
}
`;export{e as default};