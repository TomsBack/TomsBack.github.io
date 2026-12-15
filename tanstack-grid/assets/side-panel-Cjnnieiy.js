var e=`import { Button } from "@mui/material";
import { useState, type JSX } from "react";

import Grid, {
    clearGridPersistence,
    dateColumn,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type PersistenceConfig,
} from "../../../index";
import { ControlBar } from "../../shell/controls";
import { makeEmployees, type Employee } from "../../data/d1-employees";

const rows = makeEmployees(500);

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", { size: 160 }),
    textColumn("email", { size: 240 }),
    textColumn("department", { size: 150 }),
    textColumn("role", { size: 160 }),
    textColumn("city", { size: 130 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
    numberColumn("rating", { size: 100, locale: "en-US", format: { minimumFractionDigits: 1 } }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

const persistence: PersistenceConfig = { key: "tg-demo-side-panel" };
const features = { sidePanel: true };

export default function SidePanelDemo(): JSX.Element {
    // A new key remounts the grid, so it reads the cleared storage again.
    const [generation, setGeneration] = useState(0);
    return (
        <>
            <ControlBar>
                <Button
                    variant="outlined"
                    onClick={() => {
                        clearGridPersistence({ key: persistence.key });
                        setGeneration((g) => g + 1);
                    }}
                >
                    Forget layout
                </Button>
            </ControlBar>
            <Grid
                key={generation}
                data={rows}
                columns={columns}
                features={features}
                persistence={persistence}
                height={520}
            />
        </>
    );
}
`;export{e as default};