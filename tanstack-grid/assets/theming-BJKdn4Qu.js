var e=`import { Box, Paper, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { useMemo, useState, type JSX } from "react";
import Grid, { numberColumn, textColumn, type GridState } from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";
import { ControlBar, LabeledControl } from "../../shell/controls";

const rows = makeEmployees(60);

const PALETTES = {
    Blue: "#1976d2",
    Teal: "#00796b",
    Purple: "#7b1fa2",
} as const;

type PaletteName = keyof typeof PALETTES;

// \`palette.grid\` sets the grid's own colors; the rest still comes from the palette.
const CUSTOM_GRID = {
    light: { frame: "#7e57c2", headDivider: "#b39ddb", sortedBg: "rgba(126, 87, 194, 0.08)" },
    dark: { frame: "#b39ddb", headDivider: "#5e35b1", sortedBg: "rgba(179, 157, 219, 0.1)" },
} as const;

const columns = [
    numberColumn<Employee>("id", { header: "ID", size: 70 }),
    textColumn<Employee>("name"),
    textColumn<Employee>("department"),
    numberColumn<Employee>("salary", {
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
];

const rowId = (e: Employee) => String(e.id);
const SELECTED: GridState["rowSelection"] = { "2": true, "4": true };

function LabeledGrid({ title, plainCells }: { title: string; plainCells: boolean }): JSX.Element {
    return (
        <Box component="section" aria-label={title} sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" component="h2" sx={{ mb: 1 }}>
                {title}
            </Typography>
            <Grid
                data={rows}
                columns={columns}
                getRowId={rowId}
                height={420}
                initialPageSize={25}
                initialRowSelection={SELECTED}
                plainCells={plainCells}
            />
        </Box>
    );
}

export default function ThemingDemo(): JSX.Element {
    const [palette, setPalette] = useState<PaletteName>("Blue");
    const [custom, setCustom] = useState(false);
    const gallery = useTheme();
    const galleryDark = gallery.palette.mode === "dark";
    // A local pick holds until the gallery mode changes.
    const [pick, setPick] = useState<{ galleryDark: boolean; dark: boolean } | null>(null);
    const dark = pick && pick.galleryDark === galleryDark ? pick.dark : galleryDark;
    const setDark = (next: boolean) => setPick({ galleryDark, dark: next });
    const theme = useMemo(
        () =>
            createTheme({
                // The gallery's component overrides (toggle labels keep their case).
                components: gallery.components,
                palette: {
                    mode: dark ? "dark" : "light",
                    primary: { main: PALETTES[palette] },
                    ...(custom && { grid: CUSTOM_GRID[dark ? "dark" : "light"] }),
                },
            }),
        [palette, dark, custom, gallery.components],
    );

    return (
        <>
            {/* The controls keep the gallery's theme, so a dark pick on a light page stays readable. */}
            <ControlBar>
                <LabeledControl label="Primary color" id="theming-palette">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={palette}
                            aria-labelledby={labelId}
                            onChange={(_, next: PaletteName | null) => next && setPalette(next)}
                        >
                            {Object.keys(PALETTES).map((name) => (
                                <ToggleButton key={name} value={name}>
                                    {name}
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                <LabeledControl label="Mode" id="theming-mode">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={dark ? "dark" : "light"}
                            aria-labelledby={labelId}
                            onChange={(_, next: string | null) => next && setDark(next === "dark")}
                        >
                            <ToggleButton value="light">Light</ToggleButton>
                            <ToggleButton value="dark">Dark</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
                <LabeledControl label="Grid colors" id="theming-grid-colors">
                    {(labelId) => (
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={custom ? "custom" : "theme"}
                            aria-labelledby={labelId}
                            onChange={(_, next: string | null) =>
                                next && setCustom(next === "custom")
                            }
                        >
                            <ToggleButton value="theme">From palette</ToggleButton>
                            <ToggleButton value="custom">palette.grid</ToggleButton>
                        </ToggleButtonGroup>
                    )}
                </LabeledControl>
            </ControlBar>
            <ThemeProvider theme={theme}>
                <Paper
                    variant="outlined"
                    sx={{
                        p: 2,
                        display: "grid",
                        gap: 2,
                        gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
                    }}
                >
                    <LabeledGrid title="MUI cells" plainCells={false} />
                    <LabeledGrid title="Plain cells" plainCells />
                </Paper>
            </ThemeProvider>
        </>
    );
}
`;export{e as default};