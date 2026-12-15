var e=`import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { useMemo, useState, type JSX, type ReactNode } from "react";
import rtlPlugin from "stylis-plugin-rtl";

import Grid, {
    dateColumn,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridDensity,
    type GridState,
} from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";
import { Choices, ControlBar, type Choice } from "../../shell/controls";
import {
    DEFAULT_SETTINGS,
    PRIMARIES,
    studioCode,
    studioGridProps,
    studioThemeOptions,
    type PrimaryName,
    type StudioSettings,
} from "./studioTheme";

const rows = makeEmployees(300);

const columns: GridColumnDef<Employee>[] = [
    numberColumn("id", { header: "ID", size: 70 }),
    textColumn("name", { size: 160 }),
    textColumn("email", { size: 240 }),
    textColumn("department", { size: 150 }),
    textColumn("role", { size: 190 }),
    textColumn("city", { size: 130 }),
    numberColumn("salary", {
        size: 130,
        locale: "en-US",
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
    }),
    numberColumn("rating", { size: 100, locale: "en-US", format: { minimumFractionDigits: 1 } }),
    dateColumn("startDate", { header: "Start date", size: 140, locale: "en-US" }),
];

const rowId = (e: Employee) => String(e.id);
const SELECTED: GridState["rowSelection"] = { "3": true, "4": true };
const PINNED: GridState["columnPinning"] = { start: ["name"], end: [] };

const options = <V extends string | number>(pairs: ReadonlyArray<[V, string]>): Choice<V>[] =>
    pairs.map(([value, label]) => ({ value, label }));

const MODES = options<StudioSettings["mode"]>([
    ["light", "Light"],
    ["dark", "Dark"],
]);
const DENSITIES = options<GridDensity>([
    ["compact", "Compact"],
    ["standard", "Standard"],
    ["comfortable", "Comfortable"],
]);
const COLORS = options<PrimaryName>(
    (Object.keys(PRIMARIES) as PrimaryName[]).map((name) => [name, name]),
);
const HEADERS = options<StudioSettings["header"]>([
    ["plain", "Plain"],
    ["tinted", "Tinted"],
    ["filled", "Filled"],
    ["caps", "Small caps"],
]);
const STRIPES = options<StudioSettings["stripes"]>([
    ["off", "Off"],
    ["gray", "Gray"],
    ["tinted", "Tinted"],
]);
const HOVERS = options<StudioSettings["hover"]>([
    ["gray", "Gray"],
    ["tinted", "Tinted"],
]);
const SELECTIONS = options<StudioSettings["selection"]>([
    ["soft", "Soft"],
    ["strong", "Strong"],
]);
const BORDERS = options<StudioSettings["borders"]>([
    ["soft", "Soft"],
    ["strong", "Strong"],
    ["columns", "Column lines"],
]);
const FONT_CHOICES = options<StudioSettings["font"]>([
    ["roboto", "Roboto"],
    ["system", "System"],
    ["serif", "Serif"],
    ["mono", "Mono"],
]);
const TEXT_SIZES = options<StudioSettings["textSize"]>([
    [13, "Small"],
    [14, "Medium"],
    [15, "Large"],
]);
const ROW_HEIGHTS = options<StudioSettings["rowHeight"]>([
    [0, "From density"],
    [36, "36 px"],
    [48, "48 px"],
    [60, "60 px"],
]);
const HEADER_HEIGHTS = options<StudioSettings["headerHeight"]>([
    [0, "From density"],
    [48, "48 px"],
    [64, "64 px"],
]);
const CORNERS = options<StudioSettings["corners"]>([
    ["square", "Square"],
    ["rounded", "Rounded"],
]);
const PIN_SHADOWS = options<StudioSettings["pinShadow"]>([
    ["soft", "Soft"],
    ["strong", "Strong"],
    ["off", "Off"],
]);
const DIRECTIONS = options<StudioSettings["direction"]>([
    ["ltr", "Left to right"],
    ["rtl", "Right to left"],
]);

// MUI's right-to-left setup: the plugin mirrors MUI's styles, \`dir\` the layout.
const rtlCache = createCache({ key: "studiortl", stylisPlugins: [rtlPlugin] });
const Direction = ({ rtl, children }: { rtl: boolean; children: ReactNode }) =>
    rtl ? (
        <CacheProvider value={rtlCache}>
            <div dir="rtl">{children}</div>
        </CacheProvider>
    ) : (
        children
    );

function Section({ title, children }: { title: string; children: JSX.Element[] }): JSX.Element {
    return (
        <Box component="section" aria-label={title}>
            <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
                {title}
            </Typography>
            <ControlBar>{children}</ControlBar>
        </Box>
    );
}

export default function ThemeStudioDemo(): JSX.Element {
    const gallery = useTheme();
    const defaults = { ...DEFAULT_SETTINGS, mode: gallery.palette.mode };
    const [s, setS] = useState<StudioSettings>(defaults);
    const [copied, setCopied] = useState(false);
    const set =
        <K extends keyof StudioSettings>(k: K) =>
        (value: StudioSettings[K]) => {
            setCopied(false);
            setS((old) => ({ ...old, [k]: value }));
        };
    const theme = useMemo(() => {
        const own = studioThemeOptions(s);
        // The gallery's component overrides come first; the studio's table cell looks win.
        return createTheme({ ...own, components: { ...gallery.components, ...own.components } });
    }, [s, gallery.components]);
    const gridProps = studioGridProps(s);
    const code = useMemo(() => studioCode(s), [s]);
    const copy = () => {
        void navigator.clipboard.writeText(code).then(() => setCopied(true));
    };

    return (
        <>
            {/* The controls keep the gallery's theme; only the preview takes the studio's. */}
            <Paper variant="outlined" sx={{ p: 2, mb: 2, display: "grid", gap: 1 }}>
                <Section title="Colors">
                    <Choices label="Mode" value={s.mode} options={MODES} onChange={set("mode")} />
                    <Choices
                        label="Primary color"
                        value={s.primary}
                        options={COLORS}
                        onChange={set("primary")}
                    />
                    <Choices
                        label="Header"
                        value={s.header}
                        options={HEADERS}
                        onChange={set("header")}
                    />
                </Section>
                <Section title="Rows">
                    <Choices
                        label="Density"
                        value={s.density}
                        options={DENSITIES}
                        onChange={set("density")}
                    />
                    <Choices
                        label="Row height"
                        value={s.rowHeight}
                        options={ROW_HEIGHTS}
                        onChange={set("rowHeight")}
                    />
                    <Choices
                        label="Stripes"
                        value={s.stripes}
                        options={STRIPES}
                        onChange={set("stripes")}
                    />
                    <Choices
                        label="Hover"
                        value={s.hover}
                        options={HOVERS}
                        onChange={set("hover")}
                    />
                    <Choices
                        label="Selection"
                        value={s.selection}
                        options={SELECTIONS}
                        onChange={set("selection")}
                    />
                </Section>
                <Section title="Text and lines">
                    <Choices
                        label="Font"
                        value={s.font}
                        options={FONT_CHOICES}
                        onChange={set("font")}
                    />
                    <Choices
                        label="Text size"
                        value={s.textSize}
                        options={TEXT_SIZES}
                        onChange={set("textSize")}
                    />
                    <Choices
                        label="Borders"
                        value={s.borders}
                        options={BORDERS}
                        onChange={set("borders")}
                    />
                    <Choices
                        label="Header height"
                        value={s.headerHeight}
                        options={HEADER_HEIGHTS}
                        onChange={set("headerHeight")}
                    />
                    <Choices
                        label="Corners"
                        value={s.corners}
                        options={CORNERS}
                        onChange={set("corners")}
                    />
                    <Choices
                        label="Pinned column shadow"
                        value={s.pinShadow}
                        options={PIN_SHADOWS}
                        onChange={set("pinShadow")}
                    />
                    <Choices
                        label="Direction"
                        value={s.direction}
                        options={DIRECTIONS}
                        onChange={set("direction")}
                    />
                </Section>
            </Paper>
            <ThemeProvider theme={theme}>
                <Paper
                    variant="outlined"
                    aria-label="Preview"
                    component="section"
                    sx={{ p: 2, mb: 2 }}
                >
                    <Direction rtl={s.direction === "rtl"}>
                        <Grid
                            {...gridProps}
                            data={rows}
                            columns={columns}
                            getRowId={rowId}
                            height={440}
                            initialPageSize={25}
                            initialRowSelection={SELECTED}
                            initialColumnPinning={PINNED}
                            onDensityChange={set("density")}
                        />
                    </Direction>
                </Paper>
            </ThemeProvider>
            <Paper variant="outlined" component="section" aria-label="Code" sx={{ p: 2 }}>
                <Stack
                    direction="row"
                    useFlexGap
                    sx={{ alignItems: "center", gap: 1, mb: 1, flexWrap: "wrap" }}
                >
                    <Typography variant="subtitle2" component="h2" sx={{ flexGrow: 1 }}>
                        Code for this look
                    </Typography>
                    <Button
                        size="small"
                        startIcon={<RestartAltIcon />}
                        onClick={() => {
                            setCopied(false);
                            setS(defaults);
                        }}
                    >
                        Reset
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        startIcon={<ContentCopyIcon />}
                        onClick={copy}
                    >
                        {copied ? "Copied" : "Copy code"}
                    </Button>
                </Stack>
                <Box
                    component="pre"
                    aria-label="Theme code"
                    sx={{
                        m: 0,
                        p: 1.5,
                        overflow: "auto",
                        maxHeight: 420,
                        fontSize: 13,
                        bgcolor: "action.hover",
                        borderRadius: 1,
                    }}
                >
                    <code>{code}</code>
                </Box>
            </Paper>
        </>
    );
}
`;export{e as default};