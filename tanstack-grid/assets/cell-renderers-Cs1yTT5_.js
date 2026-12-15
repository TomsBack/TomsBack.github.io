var e=`import { Box, Button } from "@mui/material";
import { useMemo, useState, type JSX } from "react";
import Grid, {
    avatarColumn,
    booleanIconColumn,
    currencyColumn,
    linkColumn,
    progressColumn,
    ratingColumn,
    sparklineColumn,
    statusColumn,
    textColumn,
    type GridColumnDef,
} from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";
import { seededRandom } from "../../data/d3-random";
import { ControlBar, ValueRow } from "../../shell/controls";

interface Person extends Employee {
    /** Sales of the last 12 months, in thousands. */
    sales: number[];
    /** Salary change since last year, in percent. */
    raise: number;
}

const random = seededRandom(7);
const rows: Person[] = makeEmployees(200).map((e) => {
    let level = 20 + random() * 40;
    const sales = Array.from({ length: 12 }, () => {
        level = Math.max(2, level + (random() - 0.45) * 12);
        return Math.round(level);
    });
    return { ...e, sales, raise: Math.round((random() - 0.3) * 10) };
});

const buildColumns = (onOpen: (p: Person) => void): GridColumnDef<Person>[] => [
    avatarColumn<Person>("name", { size: 200 }),
    statusColumn<Person>("department", {
        size: 140,
        colors: {
            Engineering: "primary",
            Sales: "success",
            Marketing: "info",
            Finance: "warning",
            Support: "info",
            Design: "error",
        },
    }),
    progressColumn<Person>("progress", { size: 170 }),
    ratingColumn<Person>("rating", { size: 130 }),
    sparklineColumn<Person>("sales", { header: "Sales, 12 months" }),
    sparklineColumn<Person>("sales", {
        id: "salesBars",
        header: "Sales by month",
        variant: "bar",
        color: "success",
    }),
    currencyColumn<Person>("salary", {
        size: 140,
        locale: "en-US",
        format: { maximumFractionDigits: 0 },
        trend: (p) => p.raise,
    }),
    linkColumn<Person>("website", { size: 200 }),
    booleanIconColumn<Person>("active", {
        header: "Active",
        trueLabel: "Active",
        falseLabel: "Away",
    }),
    textColumn<Person>((p) => p.id, {
        id: "actions",
        header: "Profile",
        size: 110,
        enableSorting: false,
        enableColumnFilter: false,
        cell: (info) => (
            <Box>
                <Button size="small" onClick={() => onOpen(info.row.original)}>
                    Open
                </Button>
            </Box>
        ),
    }),
];

export default function CellRenderersDemo(): JSX.Element {
    const [opened, setOpened] = useState<Person | null>(null);
    const columns = useMemo(() => buildColumns(setOpened), []);

    return (
        <>
            <ControlBar>
                <ValueRow label="Opened profile" value={opened ? opened.name : "None"} />
            </ControlBar>
            <Grid data={rows} columns={columns} height={480} rowHeight={44} initialPageSize={25} />
        </>
    );
}
`;export{e as default};