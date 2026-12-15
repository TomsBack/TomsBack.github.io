var e=`import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import { cs } from "date-fns/locale/cs";
import { useCallback, useMemo, useState, type JSX } from "react";
import { csCZ, enUS, GridLocaleProvider, type GridDensity } from "../../../index";
import { useDemoLanguage } from "../../shell/demoLanguage";
import { type AtlasPrefs, AtlasShell } from "./shell/AtlasShell";
import { setAtlasLanguage } from "./shell/language";

const PREFS_KEY = "meridian-atlas-prefs";

/** Choices made inside Atlas; unset ones follow the gallery's language and theme. */
type StoredPrefs = Partial<AtlasPrefs>;

const readPrefs = (): StoredPrefs => {
    try {
        return JSON.parse(globalThis.localStorage?.getItem(PREFS_KEY) ?? "{}") as StoredPrefs;
    } catch {
        return {};
    }
};

const MERIDIAN = { light: "#2e5aac", dark: "#8fb3ff" } as const;

export default function Atlas(): JSX.Element {
    const gallery = useTheme();
    const galleryLanguage = useDemoLanguage();
    const [stored, setStored] = useState<StoredPrefs>(readPrefs);
    const language = stored.language ?? galleryLanguage;
    const dark = stored.dark ?? gallery.palette.mode === "dark";
    const density: GridDensity = stored.density ?? "standard";
    // Module and command titles are getters that read it while this render runs.
    setAtlasLanguage(language);

    const onPrefs = useCallback((change: Partial<AtlasPrefs>) => {
        setStored((prev) => {
            const next = { ...prev, ...change };
            try {
                globalThis.localStorage?.setItem(PREFS_KEY, JSON.stringify(next));
            } catch {
                // A full quota: the choice lasts this visit.
            }
            return next;
        });
    }, []);

    // The workspace density reaches every grid through the theme; a grid's Density button sets it.
    const theme = useMemo(
        () =>
            createTheme({
                palette: {
                    mode: dark ? "dark" : "light",
                    primary: { main: dark ? MERIDIAN.dark : MERIDIAN.light },
                },
                components: {
                    MuiToggleButton: { styleOverrides: { root: { textTransform: "none" } } },
                    MuiButton: { styleOverrides: { root: { textTransform: "none" } } },
                    TanstackGrid: {
                        defaultProps: {
                            density,
                            onDensityChange: (next: GridDensity) => onPrefs({ density: next }),
                        },
                    },
                },
            }),
        [dark, density, onPrefs],
    );

    return (
        <ThemeProvider theme={theme}>
            <LocalizationProvider
                dateAdapter={AdapterDateFns}
                adapterLocale={language === "cs" ? cs : undefined}
            >
                <GridLocaleProvider locale={language === "cs" ? csCZ : enUS}>
                    <div lang={language}>
                        <AtlasShell
                            language={language}
                            dark={dark}
                            density={density}
                            onPrefs={onPrefs}
                        />
                    </div>
                </GridLocaleProvider>
            </LocalizationProvider>
        </ThemeProvider>
    );
}
`;export{e as default};