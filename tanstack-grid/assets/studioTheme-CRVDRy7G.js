var e=`import type { ThemeOptions } from "@mui/material/styles";
import type { GridDensity, GridPalette } from "../../../index";

export const PRIMARIES = {
    Blue: "#1976d2",
    Teal: "#00897b",
    Purple: "#7e57c2",
    Orange: "#ef6c00",
    Pink: "#d81b60",
} as const;

export type PrimaryName = keyof typeof PRIMARIES;

export const FONTS = {
    roboto: undefined,
    system: 'system-ui, "Segoe UI", Helvetica, Arial, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace',
} as const;

export interface StudioSettings {
    mode: "light" | "dark";
    density: GridDensity;
    primary: PrimaryName;
    header: "plain" | "tinted" | "filled" | "caps";
    stripes: "off" | "gray" | "tinted";
    hover: "gray" | "tinted";
    selection: "soft" | "strong";
    borders: "soft" | "strong" | "columns";
    font: keyof typeof FONTS;
    textSize: 13 | 14 | 15;
    /** 0: from the density. */
    rowHeight: 0 | 36 | 48 | 60;
    /** 0: from the density. */
    headerHeight: 0 | 48 | 64;
    corners: "square" | "rounded";
    pinShadow: "soft" | "strong" | "off";
    direction: "ltr" | "rtl";
}

export const DEFAULT_SETTINGS: StudioSettings = {
    mode: "light",
    density: "standard",
    primary: "Blue",
    header: "plain",
    stripes: "off",
    hover: "gray",
    selection: "soft",
    borders: "soft",
    font: "roboto",
    textSize: 14,
    rowHeight: 0,
    headerHeight: 0,
    corners: "square",
    pinShadow: "soft",
    direction: "ltr",
};

// MUI's default paper colors, which the mixed colors sit on.
const PAPER = { light: [255, 255, 255], dark: [18, 18, 18] } as const;

const channels = (hex: string): number[] =>
    [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

const rgba = (hex: string, alpha: number) => \`rgba(\${channels(hex).join(", ")}, \${alpha})\`;

/** \`hex\` over the mode's paper at \`amount\`, as an opaque color: sticky cells need one. */
const mix = (hex: string, amount: number, mode: StudioSettings["mode"]): string => {
    const top = channels(hex);
    const out = PAPER[mode].map((b, i) => Math.round(top[i] * amount + b * (1 - amount)));
    return \`rgb(\${out.join(", ")})\`;
};

/** The stripe color, or undefined when stripes are off. */
export function stripeColor(s: StudioSettings): string | undefined {
    if (s.stripes === "off") return undefined;
    const base =
        s.stripes === "gray" ? (s.mode === "dark" ? "#ffffff" : "#000000") : PRIMARIES[s.primary];
    const dark = s.mode === "dark";
    return mix(base, s.stripes === "gray" ? (dark ? 0.06 : 0.035) : dark ? 0.12 : 0.07, s.mode);
}

/** Header variables: set on the header, they reach only the header cells. */
const headerVars = (s: StudioSettings): Record<string, string> | undefined => {
    const primary = PRIMARIES[s.primary];
    if (s.header === "tinted") return { "--tg-bg": mix(primary, 0.12, s.mode) };
    if (s.header !== "filled") return undefined;
    return {
        "--tg-bg": primary,
        "--tg-muted": "rgba(255, 255, 255, 0.8)",
        "--tg-dim": "rgba(255, 255, 255, 0.8)",
        "--tg-active": "#ffffff",
        "--tg-head-divider": "rgba(255, 255, 255, 0.35)",
    };
};

/** What the studio passes to \`createTheme\`, without the gallery's own component overrides. */
export function studioThemeOptions(s: StudioSettings): ThemeOptions {
    const primary = PRIMARIES[s.primary];
    const dark = s.mode === "dark";
    const ink = dark ? "#ffffff" : "#000000";
    const grid: Partial<GridPalette> = {};
    const header: Record<string, unknown> = {};

    if (s.borders === "strong" || s.borders === "columns") {
        const line = rgba(ink, dark ? 0.28 : 0.22);
        grid.border = line;
        grid.frame = rgba(ink, dark ? 0.4 : 0.35);
        grid.headDivider = line;
        grid.pinBorder = line;
    }
    if (s.pinShadow === "strong") {
        grid.pinShadow = dark ? "rgba(0, 0, 0, 0.9)" : "rgba(0, 0, 0, 0.4)";
        grid.pinEdge = primary;
    } else if (s.pinShadow === "off") {
        grid.pinShadow = "transparent";
    }
    if (s.hover === "tinted") grid.rowHover = rgba(primary, dark ? 0.16 : 0.08);
    if (s.selection === "strong") {
        grid.rowSelected = rgba(primary, dark ? 0.4 : 0.24);
        grid.rowSelectedHover = rgba(primary, dark ? 0.48 : 0.32);
    }
    const stripe = stripeColor(s);
    if (stripe) grid.rowStripe = stripe;
    if (s.header === "filled") header.color = "#ffffff";
    if (s.header === "caps") {
        header.textTransform = "uppercase";
        header.letterSpacing = "0.06em";
        header.fontSize = "0.75rem";
    }

    const vars = headerVars(s);
    const styleOverrides = {
        ...(vars && { columnHeaders: vars }),
        ...(Object.keys(header).length > 0 && { columnHeader: header }),
        ...(s.corners === "rounded" && { virtualScroller: { borderRadius: 12 } }),
    };
    return {
        ...(s.direction === "rtl" && { direction: "rtl" as const }),
        palette: {
            mode: s.mode,
            primary: { main: primary },
            ...(Object.keys(grid).length > 0 && { grid }),
        },
        ...((FONTS[s.font] || s.textSize !== 14) && {
            typography: {
                ...(FONTS[s.font] && { fontFamily: FONTS[s.font] }),
                ...(s.textSize !== 14 && { fontSize: s.textSize }),
            },
        }),
        ...(Object.keys(styleOverrides).length > 0 && {
            components: { TanstackGrid: { styleOverrides } },
        }),
    };
}

/** The Grid props this look sets beyond the theme. */
export function studioGridProps(s: StudioSettings) {
    const lines = s.borders === "columns";
    return {
        density: s.density,
        rowHeight: s.rowHeight || undefined,
        columnHeaderHeight: s.headerHeight || undefined,
        stripedRows: s.stripes !== "off" || undefined,
        showCellVerticalBorder: lines || undefined,
        showColumnVerticalBorder: lines || undefined,
    };
}

const key = (k: string) => (/^[A-Za-z_$][\\w$]*$/.test(k) ? k : JSON.stringify(k));

/** A value as TypeScript source, 4-space indented. */
export function formatValue(value: unknown, indent = ""): string {
    if (value && typeof value === "object") {
        const entries = Object.entries(value).filter(([, v]) => v !== undefined);
        if (entries.length === 0) return "{}";
        const inner = \`\${indent}    \`;
        const lines = entries.map(([k, v]) => \`\${inner}\${key(k)}: \${formatValue(v, inner)},\`);
        return \`{\\n\${lines.join("\\n")}\\n\${indent}}\`;
    }
    // Font stacks read better in single quotes than with escaped double quotes.
    if (typeof value === "string" && value.includes('"') && !value.includes("'"))
        return \`'\${value}'\`;
    return JSON.stringify(value);
}

/** The code that gives a grid this look: \`createTheme\` and the Grid props. */
export function studioCode(s: StudioSettings): string {
    const props = Object.entries(studioGridProps(s))
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => (v === true ? k : typeof v === "string" ? \`\${k}="\${v}"\` : \`\${k}={\${v}}\`));
    const grid = [
        "<Grid",
        ...["data={rows}", "columns={columns}", ...props].map((p) => \`    \${p}\`),
        "/>",
    ];
    const theme = \`const theme = createTheme(\${formatValue(studioThemeOptions(s))});\`;
    const indent = (lines: string[], by: string) => lines.map((l) => by + l);
    if (s.direction === "rtl")
        return [
            'import createCache from "@emotion/cache";',
            'import { CacheProvider } from "@emotion/react";',
            'import { createTheme, ThemeProvider } from "@mui/material/styles";',
            'import rtlPlugin from "stylis-plugin-rtl";',
            'import Grid from "tanstack-grid";',
            "",
            'const rtlCache = createCache({ key: "muirtl", stylisPlugins: [rtlPlugin] });',
            theme,
            "",
            "<CacheProvider value={rtlCache}>",
            "    <ThemeProvider theme={theme}>",
            '        <div dir="rtl">',
            ...indent(grid, "            "),
            "        </div>",
            "    </ThemeProvider>",
            "</CacheProvider>",
        ].join("\\n");
    return [
        'import { createTheme, ThemeProvider } from "@mui/material/styles";',
        'import Grid from "tanstack-grid";',
        "",
        theme,
        "",
        "<ThemeProvider theme={theme}>",
        ...indent(grid, "    "),
        "</ThemeProvider>",
    ].join("\\n");
}
`;export{e as default};