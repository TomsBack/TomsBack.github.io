var e=`import {
    Button,
    Dialog,
    DialogActions,
    DialogTitle,
    FormControlLabel,
    Stack,
    Switch,
    TextField,
} from "@mui/material";
import { useCallback, useState } from "react";

import Grid, {
    numberColumn,
    textColumn,
    type CellEditCommit,
    type GridClipboardProps,
    type GridColumnDef,
    type GridState,
} from "../../../index";
import { type Choice, Choices, ControlBar, ValueRow } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";

const initialRows = makeEmployees(200);
// A slow save, like a server round trip: copies show the new name before it lands in the data.
const SAVE_MS = 1500;

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", { size: 170, meta: { editable: true } }),
    textColumn("department", { size: 150 }),
    textColumn("country", { size: 120 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
];

const ids = (list: readonly string[] | undefined) => (list?.length ? list.join(", ") : "None");

type SalaryCopy = "number" | "shown";
const SALARY_COPY: readonly Choice<SalaryCopy>[] = [
    { value: "number", label: "Number" },
    { value: "shown", label: "As shown" },
];
const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
});
const copyAsShown: GridClipboardProps<Employee>["processCellForCopy"] = ({ field, value }) =>
    field === "salary" && typeof value === "number" ? usd.format(value) : String(value ?? "");
// Pasted names lose stray spaces from the source sheet.
const trimPasted: GridClipboardProps<Employee>["processCellFromPaste"] = ({ text }) => text.trim();
const lineCount = (text: string) => text.split(/\\r?\\n/).length;

interface PasteAsk {
    rows: number;
    answer: (ok: boolean) => void;
}

export default function ClipboardMenuDemo() {
    const [pinned, setPinned] = useState<GridState["rowPinning"]>({ top: [], bottom: [] });
    const [rows, setRows] = useState(initialRows);
    const [salaryCopy, setSalaryCopy] = useState<SalaryCopy>("number");
    const [lastCopy, setLastCopy] = useState("None");
    const [textSelect, setTextSelect] = useState(false);
    const [ask, setAsk] = useState<PasteAsk | null>(null);
    // More than one pasted line asks first.
    const confirmPaste = useCallback<NonNullable<GridClipboardProps<Employee>["onBeforePaste"]>>(
        ({ rows: lines }) =>
            lines.length < 2 ||
            new Promise<boolean>((resolve) =>
                setAsk({
                    rows: lines.length,
                    answer: (ok) => {
                        setAsk(null);
                        resolve(ok);
                    },
                }),
            ),
        [],
    );
    const save = useCallback(
        ({ rowId, value }: CellEditCommit<Employee>) =>
            new Promise<void>((resolve) =>
                setTimeout(() => {
                    setRows((list) =>
                        list.map((r) =>
                            employeeId(r) === rowId ? { ...r, name: String(value) } : r,
                        ),
                    );
                    resolve();
                }, SAVE_MS),
            ),
        [],
    );
    return (
        <Stack useFlexGap sx={{ gap: 2 }}>
            <Stack>
                <ControlBar>
                    <ValueRow label="Pinned top" value={ids(pinned.top)} />
                    <ValueRow label="Pinned bottom" value={ids(pinned.bottom)} />
                    <Choices
                        label="Salary copy"
                        value={salaryCopy}
                        options={SALARY_COPY}
                        onChange={setSalaryCopy}
                    />
                    <ValueRow label="Copied lines" value={lastCopy} />
                    <FormControlLabel
                        label="Text selection"
                        control={
                            <Switch checked={textSelect} onChange={(_, on) => setTextSelect(on)} />
                        }
                    />
                </ControlBar>
                <Grid
                    data={rows}
                    columns={columns}
                    getRowId={employeeId}
                    rowPinning={pinned}
                    onRowPinningChange={setPinned}
                    onCellEditCommit={save}
                    processCellForCopy={salaryCopy === "shown" ? copyAsShown : undefined}
                    processCellFromPaste={trimPasted}
                    onBeforePaste={confirmPaste}
                    onClipboardCopy={(text) => setLastCopy(String(lineCount(text)))}
                    // Rows select by checkbox only, so Ctrl+C on a clicked cell copies just that cell.
                    selection={{ clickMode: "none" }}
                    // A drag in the cells selects their text for the browser's own copy.
                    cellTextSelection={textSelect}
                    initialPageSize={25}
                    height={520}
                />
            </Stack>
            <Dialog open={!!ask} onClose={() => ask?.answer(false)}>
                <DialogTitle>Paste {ask?.rows} rows?</DialogTitle>
                <DialogActions>
                    <Button onClick={() => ask?.answer(false)}>Cancel</Button>
                    <Button variant="contained" onClick={() => ask?.answer(true)}>
                        Paste
                    </Button>
                </DialogActions>
            </Dialog>
            <TextField
                label="Paste area"
                multiline
                minRows={4}
                sx={{ maxWidth: 720 }}
                slotProps={{ htmlInput: { style: { fontFamily: "monospace", whiteSpace: "pre" } } }}
            />
        </Stack>
    );
}
`;export{e as default};