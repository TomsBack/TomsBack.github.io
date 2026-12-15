var e=`import { Button } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";

import Grid, {
    numberColumn,
    textColumn,
    type GridApi,
    type GridColumnDef,
    type OnCellEditCommit,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";

interface Forecast {
    id: number;
    store: string;
    q1: number;
    q2: number;
    q3: number;
    q4: number;
}

const ROWS = 250_000;
const QUARTERS = ["q1", "q2", "q3", "q4"] as const;
const CITIES = ["Oslo", "Lyon", "Graz", "Porto", "Turku", "Ghent", "Brno", "Cork"];

const makeRows = (): Forecast[] => {
    const rows = new Array<Forecast>(ROWS);
    for (let i = 0; i < ROWS; i++) {
        const base = 1_000 + ((i * 7_919) % 9_000);
        rows[i] = {
            id: i + 1,
            store: \`\${CITIES[i % CITIES.length]} \${Math.floor(i / CITIES.length) + 1}\`,
            q1: base,
            q2: base + 120,
            q3: base + 240,
            q4: base + 360,
        };
    }
    return rows;
};

const money = { style: "currency", currency: "EUR", maximumFractionDigits: 0 } as const;
const columns: GridColumnDef<Forecast>[] = [
    numberColumn("id", { header: "ID", size: 90, locale: "en-US" }),
    textColumn("store", { size: 140 }),
    ...QUARTERS.map((q) =>
        numberColumn<Forecast>(q, {
            header: q.toUpperCase(),
            size: 120,
            locale: "en-US",
            format: money,
            meta: { editable: true },
        }),
    ),
];

const BLOCKS = [
    { value: 10_000, label: "10,000" },
    { value: 100_000, label: "100,000" },
    { value: 1_000_000, label: "1,000,000" },
] as const;

/** \`cells\` values as tab-separated lines four columns wide, like a copy from Excel. */
const blockText = (cells: number) => {
    const lines = new Array<string>(cells / QUARTERS.length);
    for (let i = 0; i < lines.length; i++) {
        const v = 5_000 + (i % 997);
        lines[i] = \`\${v}\\t\${v + 10}\\t\${v + 20}\\t\${v + 30}\`;
    }
    return lines.join("\\n");
};

const nf = new Intl.NumberFormat("en-US");
const rowId = (row: Forecast) => String(row.id);

export default function LargePasteDemo() {
    const [rows] = useState(makeRows);
    const [cells, setCells] = useState<number>(1_000_000);
    const [copied, setCopied] = useState("None");
    const [saved, setSaved] = useState(0);
    const apiRef = useRef<GridApi<Forecast>>(null);
    const savedRef = useRef(0);
    const frame = useRef(0);
    useEffect(() => () => cancelAnimationFrame(frame.current), []);

    // A local store: each save writes the row in place, and the readout updates once a frame.
    const commit = useCallback<OnCellEditCommit<Forecast>>(({ row, columnId, value }) => {
        row[columnId as (typeof QUARTERS)[number]] = value as number;
        savedRef.current++;
        frame.current ||= requestAnimationFrame(() => {
            frame.current = 0;
            setSaved(savedRef.current);
        });
    }, []);

    const copy = async () => {
        await navigator.clipboard.writeText(blockText(cells));
        setCopied(\`\${nf.format(cells)} cells\`);
    };

    return (
        <>
            <ControlBar>
                <Choices label="Block" value={cells} options={BLOCKS} onChange={setCells} />
                <Button size="small" variant="outlined" onClick={() => void copy()}>
                    Copy block
                </Button>
                <ValueRow label="Clipboard" value={copied} />
                <ValueRow label="Saved cells" value={nf.format(saved)} />
                <Button size="small" onClick={() => apiRef.current?.undo()}>
                    Undo
                </Button>
                <Button size="small" onClick={() => apiRef.current?.redo()}>
                    Redo
                </Button>
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={rowId}
                apiRef={apiRef}
                onCellEditCommit={commit}
                features={{ pagination: false }}
                aria-label="Sales forecast"
                height={520}
            />
        </>
    );
}
`;export{e as default};