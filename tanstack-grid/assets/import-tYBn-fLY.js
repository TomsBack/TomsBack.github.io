var e=`import { Button, FormControlLabel, Stack, Switch } from "@mui/material";
import { useEffect, useRef, useState } from "react";

import Grid, {
    GridImportButton,
    GridImportDropZone,
    importFile,
    useGridImport,
    type ConditionalFormatRule,
    type GridColumnDef,
    type GridImportResult,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import { largeCsv, PEOPLE_CSV, salesWorkbook } from "./sampleFiles";

type Row = Record<string, unknown>;

interface Sheet {
    rows: Row[];
    columns: GridColumnDef<Row>[];
    formats: readonly ConditionalFormatRule<Row>[];
    result?: GridImportResult<Row>;
}

const EMPTY: Sheet = { rows: [], columns: [], formats: [] };
// Streamed rows reach the grid at most this often: each update rebuilds the row model.
const STREAM_EVERY_MS = 400;
const FORMULAS = { formulaBar: false } as const;
const nf = new Intl.NumberFormat("en-US");

export default function ImportDemo() {
    const [sheet, setSheet] = useState<Sheet>(EMPTY);
    const [keepStyles, setKeepStyles] = useState(true);
    const [keepFormulas, setKeepFormulas] = useState(true);
    const pending = useRef<Row[]>([]);
    const flushAt = useRef(0);

    useEffect(() => {
        let live = true;
        void importFile<Row>(new File([PEOPLE_CSV], "people.csv")).then((result) => {
            if (live) setSheet({ rows: result.rows, columns: result.columns, formats: [], result });
        });
        return () => {
            live = false;
        };
    }, []);

    const imports = {
        keepStyles,
        formulas: keepFormulas,
        onRows: (rows: Row[], info: { start: number; columns: GridColumnDef<Row>[] }) => {
            if (info.start === 0) {
                pending.current = [];
                flushAt.current = performance.now() + STREAM_EVERY_MS;
                setSheet({ rows: rows.slice(), columns: info.columns, formats: [] });
                return;
            }
            pending.current.push(...rows);
            if (performance.now() < flushAt.current) return;
            flushAt.current = performance.now() + STREAM_EVERY_MS;
            const more = pending.current;
            pending.current = [];
            setSheet((s) => ({ ...s, rows: s.rows.concat(more), columns: info.columns }));
        },
        onImport: (result: GridImportResult<Row>) => {
            pending.current = [];
            setSheet({
                rows: result.rows,
                columns: result.columns,
                formats: result.conditionalFormatting,
                result,
            });
        },
    };
    const samples = useGridImport<Row>(imports);
    const info = sheet.result;

    return (
        <>
            <ControlBar>
                <GridImportButton<Row> {...imports} showLabel />
                <Button
                    variant="outlined"
                    size="small"
                    onClick={async () => samples.start(await salesWorkbook())}
                >
                    Sample workbook
                </Button>
                <Button
                    variant="outlined"
                    size="small"
                    onClick={() => samples.start(largeCsv(1_000_000))}
                >
                    CSV, 1M rows
                </Button>
                <FormControlLabel
                    control={
                        <Switch checked={keepStyles} onChange={(_, on) => setKeepStyles(on)} />
                    }
                    label="Keep styles"
                />
                <FormControlLabel
                    control={
                        <Switch checked={keepFormulas} onChange={(_, on) => setKeepFormulas(on)} />
                    }
                    label="Keep formulas"
                />
            </ControlBar>
            <GridImportDropZone<Row> {...imports}>
                <Grid<Row>
                    data={sheet.rows}
                    columns={sheet.columns}
                    conditionalFormatting={sheet.formats}
                    mergedCells={sheet.result?.mergedCells}
                    formulas={keepFormulas ? FORMULAS : undefined}
                    height={460}
                    initialPageSize={100}
                    slotProps={{
                        toolbar: { endContent: <GridImportButton<Row> {...imports} /> },
                    }}
                />
            </GridImportDropZone>
            {samples.element}
            {info && (
                <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 3, mt: 2 }}>
                    <ValueRow label="Sheet" value={info.sheetName} />
                    <ValueRow label="Rows" value={nf.format(info.rowCount)} />
                    <ValueRow
                        label="Header"
                        value={info.hasHeader ? (info.headerBold ? "Bold" : "Plain") : "None"}
                    />
                    <ValueRow label="Title rows" value={info.skippedRows} />
                    <ValueRow
                        label="Merged cells"
                        value={
                            info.merges
                                .map(
                                    (m) =>
                                        \`\${m.field} \${m.rowSpan}×\${m.colSpan} at row \${m.rowIndex + 1}\`,
                                )
                                .join(", ") || "0"
                        }
                    />
                    <ValueRow
                        label="Formulas"
                        value={
                            info.formulas
                                .slice(0, 3)
                                .map((f) => \`\${f.field}: =\${f.formula}\`)
                                .join(", ") || "0"
                        }
                    />
                </Stack>
            )}
        </>
    );
}
`;export{e as default};