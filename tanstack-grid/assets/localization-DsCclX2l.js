var e=`import { FormControlLabel, Switch } from "@mui/material";
import { useState } from "react";

import Grid, {
    dateColumn,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridLocaleText,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";
import { employeeId, makeEmployees, type Employee } from "../../data/d2-employees";
import { LANGUAGES, PACKS, type Language } from "./languages.generated";

// Module constant: a few keys over whichever pack is on.
const OVERRIDES: Partial<GridLocaleText> = {
    toolbarExport: "Download",
    noMatches: "Nobody matches",
    toolbarRowCountLabel: "Staff count",
};

const ACCENTED: Record<string, string> = { Chloe: "Chloé", Garcia: "García", Diaz: "Díaz" };

// Accented names, so a search for "garcia" shows what ignoreDiacritics changes.
const rows = makeEmployees(1_200).map((row) => ({
    ...row,
    name: row.name.replace(/Chloe|Garcia|Diaz/g, (name) => ACCENTED[name]),
}));

const columns: GridColumnDef<Employee>[] = [
    textColumn("name", { size: 170 }),
    textColumn("department", { size: 150 }),
    textColumn("country", { size: 120 }),
    numberColumn("salary", {
        size: 140,
        format: { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
        meta: { footer: "sum" },
    }),
    numberColumn("rating", { size: 100, meta: { footer: "avg" } }),
    dateColumn("startDate", { header: "Start date", size: 140 }),
];

export default function LocalizationDemo() {
    const [language, setLanguage] = useState<Language>("cs");
    const [overrides, setOverrides] = useState(false);
    const [ignoreDiacritics, setIgnoreDiacritics] = useState(true);
    return (
        <>
            <ControlBar>
                <Choices
                    label="Language"
                    value={language}
                    options={LANGUAGES}
                    onChange={setLanguage}
                />
                <FormControlLabel
                    control={<Switch checked={overrides} onChange={(_, on) => setOverrides(on)} />}
                    label="Own text"
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={ignoreDiacritics}
                            onChange={(_, on) => setIgnoreDiacritics(on)}
                        />
                    }
                    label="Accent-blind search"
                />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={employeeId}
                locale={PACKS[language]}
                localeText={overrides ? OVERRIDES : undefined}
                ignoreDiacritics={ignoreDiacritics}
                features={{ quickFilter: true, sidePanel: true }}
                initialPageSize={25}
                height={520}
            />
        </>
    );
}
`;export{e as default};