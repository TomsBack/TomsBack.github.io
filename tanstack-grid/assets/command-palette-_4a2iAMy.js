var e=`import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import SaveIcon from "@mui/icons-material/Save";
import ViewListIcon from "@mui/icons-material/ViewList";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { useCallback, useMemo, useState, type JSX } from "react";

import Grid, {
    dateColumn,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
    type GridPaletteCommand,
    type GridInitialState,
    type OnCellEditCommit,
} from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";
import { makeEmployees, type Employee } from "../../data/d1-employees";

const initialRows = makeEmployees(10_000);

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 80 }),
    textColumn("name", { size: 170, meta: { editable: true } }),
    textColumn("department", { size: 150 }),
    textColumn("role", { size: 170 }),
    textColumn("city", { size: 130 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
    numberColumn("rating", { size: 100, locale: "en-US", format: { minimumFractionDigits: 1 } }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

const features = { commandPalette: true, quickFilter: true, sidePanel: true } as const;
const getRowId = (e: Employee) => String(e.id);

interface SavedView {
    name: string;
    // Slices, density and scroll offsets: what \`initialState\` takes too.
    state: GridInitialState;
}

const INITIAL_STATE: GridInitialState = {
    pagination: { pageIndex: 0, pageSize: 25 },
    density: "standard",
};

export default function CommandPaletteDemo(): JSX.Element {
    const outer = useTheme();
    const [dark, setDark] = useState(outer.palette.mode === "dark");
    const theme = useMemo(
        () => createTheme({ palette: { mode: dark ? "dark" : "light" } }),
        [dark],
    );
    const apiRef = useGridApiRef<Employee>();
    const [views, setViews] = useState<SavedView[]>([]);
    const [last, setLast] = useState("None");
    const [rows, setRows] = useState(initialRows);
    const commit = useCallback<OnCellEditCommit<Employee>>(
        ({ rowId, columnId, value }) =>
            setRows((all) =>
                all.map((r) => (getRowId(r) === rowId ? { ...r, [columnId]: value } : r)),
            ),
        [],
    );

    const saveView = useCallback(() => {
        const state = apiRef.current?.exportState();
        if (!state) return;
        const name = \`View \${views.length + 1}\`;
        setViews([...views, { name, state }]);
        setLast(\`Saved: \${name}\`);
    }, [apiRef, views]);
    const openView = useCallback(
        (view: SavedView) => {
            apiRef.current?.restoreState(view.state);
            setLast(\`Opened: \${view.name}\`);
        },
        [apiRef],
    );

    // The app's own commands sit next to the grid's: a theme switch and saved views.
    const paletteCommands = useMemo((): GridPaletteCommand[] => {
        const commands: GridPaletteCommand[] = [
            {
                id: "theme",
                label: dark ? "Light theme" : "Dark theme",
                keywords: ["mode", "color"],
                icon: dark ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />,
                section: "Theme",
                run: () => {
                    setDark(!dark);
                    setLast(dark ? "Light theme" : "Dark theme");
                },
            },
            {
                id: "save-view",
                label: "Save view",
                icon: <SaveIcon fontSize="small" />,
                section: "Views",
                run: saveView,
            },
            ...(views.length
                ? views.map((view): GridPaletteCommand => ({
                      id: \`open-view:\${view.name}\`,
                      label: \`Open view: \${view.name}\`,
                      icon: <ViewListIcon fontSize="small" />,
                      section: "Views",
                      run: () => openView(view),
                  }))
                : [
                      {
                          id: "open-view",
                          label: "Open saved view",
                          section: "Views",
                          disabled: "No saved views",
                          run: () => {},
                      },
                  ]),
        ];
        return commands;
    }, [dark, views, saveView, openView]);

    return (
        <ThemeProvider theme={theme}>
            <ControlBar>
                <ValueRow label="Last app command" value={last} />
                <ValueRow label="Saved views" value={views.length} />
            </ControlBar>
            <Grid
                apiRef={apiRef}
                data={rows}
                columns={columns}
                getRowId={getRowId}
                features={features}
                paletteCommands={paletteCommands}
                onCellEditCommit={commit}
                initialState={INITIAL_STATE}
                aria-label="Employees"
            />
        </ThemeProvider>
    );
}
`;export{e as default};