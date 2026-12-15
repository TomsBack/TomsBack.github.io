var e=`import { Box, FormControlLabel, Switch } from "@mui/material";
import { useEffect, useState, type JSX } from "react";

import { dateColumn, Grid, numberColumn, textColumn, type GridColumnDef } from "../../../index";
import { Choices, ControlBar, Progress } from "../../shell/controls";
import { inSlices, rowsParam } from "../../data/d3-random";
import { fillSales, type Sale } from "../../data/d3-sales";

const ROW_COUNT = rowsParam(1_000_000);
const SLICE = 50_000;

const columns: GridColumnDef<Sale>[] = [
    numberColumn<Sale>("id", { header: "ID", size: 100 }),
    textColumn<Sale>("region", { size: 120 }),
    textColumn<Sale>("country", { size: 130 }),
    textColumn<Sale>("product", { size: 130 }),
    textColumn<Sale>("rep", { size: 160 }),
    numberColumn<Sale>("quantity", { aggregationFn: "sum", meta: { footer: "sum" } }),
    numberColumn<Sale>("price", {
        format: { style: "currency", currency: "USD" },
        aggregationFn: "mean",
        meta: { footer: "avg" },
    }),
    dateColumn<Sale>("date", { format: { dateStyle: "medium", timeZone: "UTC" } }),
];

const GROUP_BY = [
    { value: "none", label: "None" },
    { value: "region", label: "Region" },
    { value: "product", label: "Product" },
    { value: "region>product", label: "Region, product" },
] as const;
type GroupBy = (typeof GROUP_BY)[number]["value"];

const groupingOf = (value: GroupBy): string[] => (value === "none" ? [] : value.split(">"));
const groupByOf = (grouping: string[]): GroupBy =>
    (GROUP_BY.find((g) => g.value === (grouping.join(">") || "none"))?.value ?? "none") as GroupBy;

const saleId = (s: Sale) => String(s.id);
const HEADER_ACTIONS = { filter: "inline" } as const;
const FEATURES = { quickFilter: true } as const;
const PAGE_SIZES = [100, 1000, 10_000, { label: "All", value: ROW_COUNT }];

export default function MillionRowsDemo(): JSX.Element {
    const [rows, setRows] = useState<Sale[] | null>(null);
    const [generated, setGenerated] = useState(0);
    const [grouping, setGrouping] = useState<string[]>([]);
    const [profiles, setProfiles] = useState(false);

    useEffect(() => {
        const abort = new AbortController();
        const target = Array.from<Sale>({ length: ROW_COUNT });
        void inSlices(
            ROW_COUNT,
            SLICE,
            (s, e) => fillSales(target, s, e),
            setGenerated,
            abort.signal,
        ).then((done) => {
            if (done) setRows(target);
        });
        return () => abort.abort();
    }, []);

    return (
        <Box>
            <ControlBar>
                <Choices
                    label="Group by"
                    value={groupByOf(grouping)}
                    options={GROUP_BY}
                    onChange={(next) => setGrouping(groupingOf(next))}
                />
                <FormControlLabel
                    control={<Switch checked={profiles} onChange={(_, on) => setProfiles(on)} />}
                    label="Column profiles"
                />
            </ControlBar>
            {rows === null && <Progress label="Generated" done={generated} total={ROW_COUNT} />}
            <Grid
                data={rows ?? []}
                loading={rows === null}
                columns={columns}
                getRowId={saleId}
                grouping={grouping}
                onGroupingChange={setGrouping}
                initialPageSize={100}
                rowsPerPageOptions={PAGE_SIZES}
                headerActions={HEADER_ACTIONS}
                features={FEATURES}
                columnProfiles={profiles}
                height={560}
            />
        </Box>
    );
}
`;export{e as default};