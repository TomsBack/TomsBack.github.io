var e=`import BackIcon from "@mui/icons-material/ArrowBack";
import ForwardIcon from "@mui/icons-material/ArrowForward";
import CommandIcon from "@mui/icons-material/KeyboardCommandKey";
import DarkIcon from "@mui/icons-material/DarkModeOutlined";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import HubIcon from "@mui/icons-material/HubOutlined";
import KeyboardIcon from "@mui/icons-material/KeyboardOutlined";
import LightIcon from "@mui/icons-material/LightModeOutlined";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/SettingsOutlined";
import TourIcon from "@mui/icons-material/TourOutlined";
import TranslateIcon from "@mui/icons-material/Translate";
import {
    AppBar,
    Box,
    Divider,
    IconButton,
    LinearProgress,
    ListItemIcon,
    ListSubheader,
    Menu,
    MenuItem,
    Stack,
    Toolbar,
    Tooltip,
    Typography,
    useMediaQuery,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import { type GridDensity, type GridPaletteCommand, GridPaletteProvider } from "../../../../index";
import type { AtlasLink } from "../contract";
import { KeyMap } from "./KeyMap";
import { type AtlasLanguage, languageTag, textIn } from "./language";
import { LayoutsMenu } from "./Layouts";
import {
    closeOthers,
    closeView,
    cycleTab,
    duplicateView,
    EMPTY_LAYOUT,
    focusedView,
    focusPane,
    moveToOtherPane,
    openLink,
    setRatio,
    splitView,
    unsplit,
} from "./model";
import { NoticeToast, NotificationsButton, useNotices } from "./Notifications";
import { Pane, PaneDivider } from "./Pane";
import { Palette, type ShellCommand } from "./Palette";
import { BottomRail, Rail } from "./Rail";
import { linkSubject } from "./recent";
import { MODULES, MODULES_BY_ID, preloadModule } from "./registry";
import { GlobalSearch } from "./Search";
import { matchesShortcut, parseShortcut, typingTarget } from "./shortcuts";
import { deleteLayout, saveLayout } from "./store";
import { moduleTitle, shellText } from "./text";
import { Tour, tourDone } from "./Tour";
import { useWorkspace } from "./useWorkspace";

export interface AtlasPrefs {
    readonly language: AtlasLanguage;
    readonly dark: boolean;
    readonly density: GridDensity;
}

interface ShellProps extends AtlasPrefs {
    onPrefs: (change: Partial<AtlasPrefs>) => void;
}

const DENSITIES: readonly GridDensity[] = ["compact", "standard", "comfortable"];

/** The workspace: navigator, tabs in one or two panes, search, commands and notices. */
export function AtlasShell({ language, dark, density, onPrefs }: ShellProps): JSX.Element {
    const text = shellText(language);
    const tag = languageTag(language);
    const phone = useMediaQuery((t) => t.breakpoints.down("sm"), { noSsr: true });
    const notices = useNotices();
    const control = useWorkspace(MODULES, language, dark, notices.push);
    const { layout, update, navigate, workspace } = control;
    const rootRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [keyMapOpen, setKeyMapOpen] = useState(false);
    const [saveOpen, setSaveOpen] = useState(false);
    const [settings, setSettings] = useState<HTMLElement | null>(null);
    const [tourOpen, setTourOpen] = useState(() => !tourDone());
    const [full, setFull] = useState(false);
    const [phoneSearch, setPhoneSearch] = useState(false);
    const [events, setEvents] = useState(0);

    useEffect(() => control.bus.tap(() => setEvents((n) => n + 1)), [control.bus]);

    const view = layout ? focusedView(layout) : null;
    const activeModule = view?.module ?? null;
    const openCount = useMemo(() => {
        const counts = new Map<string, number>();
        for (const v of Object.values(layout?.views ?? {})) {
            counts.set(v.module, (counts.get(v.module) ?? 0) + 1);
        }
        return counts;
    }, [layout?.views]);

    const openModule = useCallback(
        (module: string, newTab = false) => navigate({ module }, { newTab }),
        [navigate],
    );
    const openInSplit = useCallback(
        (module: string) => {
            update((l) => {
                const target = l.panes.length > 1 ? (l.focus === 0 ? 1 : 0) : 1;
                return openLink(l, { module }, { pane: target })[0];
            }, true);
        },
        [update],
    );
    const toggleSplit = useCallback(
        () => update((l) => (l.panes.length > 1 ? unsplit(l) : splitView(l)), true),
        [update],
    );
    const closeFocused = useCallback(() => {
        update((l) => {
            const id = l.panes[l.focus]?.active;
            return id ? closeView(l, id) : l;
        }, true);
    }, [update]);
    const duplicateFocused = useCallback(() => {
        update((l) => {
            const id = l.panes[l.focus]?.active;
            return id ? duplicateView(l, id)[0] : l;
        }, true);
    }, [update]);

    const saveNamed = useCallback(
        (name: string) => {
            if (!layout) return;
            saveLayout(name, layout)
                .then(() => notices.push({ text: text.layoutSaved(name), tone: "success" }))
                .catch(() => {});
        },
        [layout, notices, text],
    );

    // Every command of the shell and the modules: the palette, the key map and grid palettes.
    const commands = useMemo<ShellCommand[]>(() => {
        const goTo = text.sectionGoTo;
        const ws = text.sectionWorkspace;
        const list: ShellCommand[] = MODULES.flatMap((m, i) => {
            const Icon = m.icon;
            const title = moduleTitle(m, language);
            return [
                {
                    id: \`go:\${m.id}\`,
                    label: text.openModule(title),
                    section: goTo,
                    shortcut: i < 9 ? \`Alt+\${i + 1}\` : undefined,
                    icon: <Icon fontSize="small" />,
                    keywords: textIn(m.description, language),
                    run: () => openModule(m.id),
                },
                {
                    id: \`new:\${m.id}\`,
                    label: text.newTabOf(title),
                    section: goTo,
                    run: () => openModule(m.id, true),
                },
            ];
        });
        list.push(
            { id: "split", label: text.split, section: ws, shortcut: "Alt+\\\\", run: toggleSplit },
            {
                id: "close-tab",
                label: text.closeTab,
                section: ws,
                shortcut: "Alt+W",
                run: closeFocused,
            },
            {
                id: "duplicate",
                label: text.duplicate,
                section: ws,
                shortcut: "Alt+Shift+N",
                run: duplicateFocused,
            },
            {
                id: "next-tab",
                label: text.nextTab,
                section: ws,
                shortcut: "Alt+.",
                run: () => update((l) => cycleTab(l, 1), true),
            },
            {
                id: "prev-tab",
                label: text.previousTab,
                section: ws,
                shortcut: "Alt+,",
                run: () => update((l) => cycleTab(l, -1), true),
            },
            // oxlint-disable-next-line react/refs -- read when the command runs
            {
                id: "search",
                label: text.searchLabel,
                section: ws,
                shortcut: "/",
                icon: <SearchIcon fontSize="small" />,
                run: () => (phone ? setPhoneSearch(true) : searchRef.current?.focus()),
            },
            {
                id: "keys",
                label: text.keyboardMap,
                section: ws,
                shortcut: "?",
                icon: <KeyboardIcon fontSize="small" />,
                run: () => setKeyMapOpen(true),
            },
            {
                id: "tour",
                label: text.tour,
                section: ws,
                icon: <TourIcon fontSize="small" />,
                run: () => setTourOpen(true),
            },
            {
                id: "theme",
                label: dark ? text.lightTheme : text.darkTheme,
                section: ws,
                shortcut: "Alt+Shift+T",
                icon: dark ? <LightIcon fontSize="small" /> : <DarkIcon fontSize="small" />,
                run: () => onPrefs({ dark: !dark }),
            },
            {
                id: "language",
                label: language === "cs" ? "English" : "Čeština",
                section: ws,
                shortcut: "Alt+Shift+L",
                keywords: text.language,
                icon: <TranslateIcon fontSize="small" />,
                run: () => onPrefs({ language: language === "cs" ? "en" : "cs" }),
            },
            ...DENSITIES.map((d) => ({
                id: \`density:\${d}\`,
                label: \`\${text.density}: \${text[d]}\`,
                section: ws,
                run: () => onPrefs({ density: d }),
            })),
            {
                id: "save-layout",
                label: text.saveLayout,
                section: text.sectionLayouts,
                shortcut: "Alt+Shift+S",
                run: () => setSaveOpen(true),
            },
            {
                id: "reset",
                label: text.resetWorkspace,
                section: text.sectionLayouts,
                run: () =>
                    control.replaceLayout(
                        openLink(EMPTY_LAYOUT, { module: MODULES[0]?.id ?? "home" })[0],
                    ),
            },
        );
        for (const m of MODULES) {
            const section = moduleTitle(m, language);
            for (const c of m.commands ?? []) {
                list.push({
                    id: \`\${m.id}:\${c.id}\`,
                    label: textIn(c.title, language),
                    section,
                    shortcut: c.shortcut,
                    keywords: c.keywords?.join(" "),
                    run: () => c.run(workspace),
                });
            }
        }
        return list;
    }, [
        closeFocused,
        control,
        dark,
        duplicateFocused,
        language,
        onPrefs,
        openModule,
        phone,
        text,
        toggleSplit,
        update,
        workspace,
    ]);

    // The same commands in every grid's own Ctrl+K palette.
    const gridCommands = useMemo<GridPaletteCommand[]>(
        () =>
            commands.map((c) => ({
                id: \`atlas:\${c.id}\`,
                label: c.label,
                section: c.section,
                shortcut: c.shortcut,
                keywords: c.keywords ? [c.keywords] : undefined,
                icon: c.icon,
                run: c.run,
            })),
        [commands],
    );

    const bindings = useMemo(() => {
        const out: {
            combo: NonNullable<ReturnType<typeof parseShortcut>>;
            command: ShellCommand;
        }[] = [];
        // The focused module's commands win a shared shortcut.
        const sorted = [...commands].sort(
            (a, b) =>
                Number(b.id.startsWith(\`\${activeModule}:\`)) -
                Number(a.id.startsWith(\`\${activeModule}:\`)),
        );
        for (const command of sorted) {
            const combo = command.shortcut ? parseShortcut(command.shortcut) : null;
            if (combo) out.push({ combo, command });
        }
        return out;
        // oxlint-disable-next-line react/preserve-manual-memoization -- the demo is not compiled by React Compiler
    }, [activeModule, commands]);

    // Capture phase: the workspace's keys come before the gallery's "/" search. Keys inside a
    // grid stay the grid's (its own Ctrl+K palette lists these commands too).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.defaultPrevented || e.repeat) return;
            const target = e.target as Element | null;
            const inside = !target || target === document.body || rootRef.current?.contains(target);
            if (!inside || target?.closest?.("[role=dialog], [role=presentation]")) return;
            const inGrid = !!target?.closest?.(".tg-root");
            const ctrlK = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === "KeyK";
            if (ctrlK) {
                if (inGrid) return;
                e.preventDefault();
                setPaletteOpen((open) => !open);
                return;
            }
            const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
            if (plain && (typingTarget(e) || inGrid)) return;
            for (const { combo, command } of bindings) {
                if (!matchesShortcut(combo, e)) continue;
                e.preventDefault();
                e.stopPropagation();
                command.run();
                return;
            }
        };
        globalThis.addEventListener("keydown", onKey, true);
        return () => globalThis.removeEventListener("keydown", onKey, true);
    }, [bindings]);

    const keyExtras = useMemo(
        () => [
            { keys: "Ctrl+K", action: text.commands, section: text.sectionWorkspace },
            { keys: "Alt+←", action: text.back, section: text.sectionWorkspace },
            { keys: "Alt+→", action: text.forward, section: text.sectionWorkspace },
            { keys: text.keyCtrlClick, action: text.newTab, section: text.sectionWorkspace },
            { keys: text.keyMiddleClick, action: text.closeTab, section: text.sectionWorkspace },
            { keys: "Delete", action: text.closeTab, section: text.sectionWorkspace },
        ],
        [text],
    );

    const onOpenLink = useCallback((link: AtlasLink) => navigate(link), [navigate]);
    const split = (layout?.panes.length ?? 1) > 1 && !phone;
    const panes = layout ? (phone ? [layout.focus] : layout.panes.map((_, i) => i)) : [];
    const subject = view?.params ? linkSubject({ module: view.module, params: view.params }) : null;
    const focusedModule = activeModule ? MODULES_BY_ID.get(activeModule) : undefined;

    return (
        <Box
            ref={rootRef}
            data-testid="atlas"
            sx={{
                display: "flex",
                flexDirection: "column",
                bgcolor: "background.default",
                color: "text.primary",
                border: full ? 0 : 1,
                borderColor: "divider",
                borderRadius: full ? 0 : 1,
                overflow: "hidden",
                position: full ? "fixed" : "relative",
                inset: full ? 0 : undefined,
                // Above the page's app bar and drawer, below menus and dialogs.
                zIndex: full ? (t) => t.zIndex.modal - 1 : undefined,
                height: full
                    ? "100dvh"
                    : { xs: "calc(100dvh - 120px)", md: "max(620px, calc(100dvh - 250px))" },
                minHeight: 480,
            }}
        >
            <AppBar position="static" elevation={0}>
                <Toolbar variant="dense" sx={{ gap: 0.5, px: { xs: 1, sm: 1.5 } }}>
                    <HubIcon sx={{ mr: 0.5 }} />
                    <Typography
                        variant="subtitle1"
                        component="h2"
                        sx={{ fontWeight: 700, mr: 1, display: { xs: "none", md: "block" } }}
                    >
                        {text.appName}
                    </Typography>
                    <Tooltip title={text.back}>
                        <span>
                            <IconButton
                                color="inherit"
                                size="small"
                                aria-label={text.back}
                                disabled={!control.canBack}
                                onClick={() => globalThis.history.back()}
                            >
                                <BackIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>
                    <Tooltip title={text.forward}>
                        <span>
                            <IconButton
                                color="inherit"
                                size="small"
                                aria-label={text.forward}
                                disabled={!control.canForward}
                                onClick={() => globalThis.history.forward()}
                            >
                                <ForwardIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>
                    <Box sx={{ flex: 1, display: "flex", justifyContent: "center", px: 1 }}>
                        {!phone && (
                            <GlobalSearch
                                modules={MODULES}
                                language={language}
                                text={text}
                                onOpen={onOpenLink}
                                inputRef={searchRef}
                            />
                        )}
                    </Box>
                    {phone && (
                        <IconButton
                            color="inherit"
                            aria-label={text.searchLabel}
                            onClick={() => setPhoneSearch((s) => !s)}
                        >
                            <SearchIcon />
                        </IconButton>
                    )}
                    <Tooltip title={\`\${text.commands} (Ctrl+K)\`}>
                        <IconButton
                            color="inherit"
                            aria-label={text.commands}
                            aria-keyshortcuts="Control+K"
                            data-tour="palette"
                            onClick={() => setPaletteOpen(true)}
                        >
                            <CommandIcon />
                        </IconButton>
                    </Tooltip>
                    <NotificationsButton
                        notices={notices}
                        text={text}
                        onOpen={onOpenLink}
                        tag={tag}
                    />
                    <LayoutsMenu
                        text={text}
                        tag={tag}
                        onSave={saveNamed}
                        onOpen={(saved) => {
                            control.replaceLayout(saved.layout);
                            notices.push({ text: text.layoutOpened(saved.name), tone: "info" });
                        }}
                        onDelete={(name) => {
                            deleteLayout(name)
                                .then(() => notices.push({ text: text.layoutDeleted(name) }))
                                .catch(() => {});
                        }}
                        onReset={() =>
                            control.replaceLayout(
                                openLink(EMPTY_LAYOUT, { module: MODULES[0]?.id ?? "home" })[0],
                            )
                        }
                        saveOpen={saveOpen}
                        onSaveOpenChange={setSaveOpen}
                    />
                    <Tooltip title={dark ? text.lightTheme : text.darkTheme}>
                        <IconButton
                            color="inherit"
                            aria-label={dark ? text.lightTheme : text.darkTheme}
                            onClick={() => onPrefs({ dark: !dark })}
                            sx={{ display: { xs: "none", sm: "inline-flex" } }}
                        >
                            {dark ? <LightIcon /> : <DarkIcon />}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={text.settings}>
                        <IconButton
                            color="inherit"
                            aria-label={text.settings}
                            aria-haspopup="menu"
                            onClick={(e) => setSettings(e.currentTarget)}
                        >
                            <SettingsIcon />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={full ? text.exitFullScreen : text.fullScreen}>
                        <IconButton
                            color="inherit"
                            aria-label={full ? text.exitFullScreen : text.fullScreen}
                            aria-pressed={full}
                            onClick={() => setFull((f) => !f)}
                            sx={{ display: { xs: "none", sm: "inline-flex" } }}
                        >
                            {full ? <FullscreenExitIcon /> : <FullscreenIcon />}
                        </IconButton>
                    </Tooltip>
                </Toolbar>
                {phone && phoneSearch && (
                    <Box sx={{ px: 1, pb: 1 }}>
                        <GlobalSearch
                            modules={MODULES}
                            language={language}
                            text={text}
                            onOpen={onOpenLink}
                            inputRef={searchRef}
                            wide
                            // oxlint-disable-next-line jsx-a11y/no-autofocus -- the user just opened this
                            autoFocus
                            onDone={() => setPhoneSearch(false)}
                        />
                    </Box>
                )}
            </AppBar>
            <Menu
                anchorEl={settings}
                open={settings !== null}
                onClose={() => setSettings(null)}
                slotProps={{ list: { "aria-label": text.settings, dense: true } }}
            >
                <ListSubheader>{text.language}</ListSubheader>
                {(["en", "cs"] as const).map((l) => (
                    <MenuItem
                        key={l}
                        lang={l}
                        selected={language === l}
                        onClick={() => onPrefs({ language: l })}
                    >
                        {l === "en" ? "English" : "Čeština"}
                    </MenuItem>
                ))}
                <ListSubheader>{text.theme}</ListSubheader>
                <MenuItem selected={!dark} onClick={() => onPrefs({ dark: false })}>
                    <ListItemIcon>
                        <LightIcon fontSize="small" />
                    </ListItemIcon>
                    {text.lightTheme}
                </MenuItem>
                <MenuItem selected={dark} onClick={() => onPrefs({ dark: true })}>
                    <ListItemIcon>
                        <DarkIcon fontSize="small" />
                    </ListItemIcon>
                    {text.darkTheme}
                </MenuItem>
                <ListSubheader>{text.density}</ListSubheader>
                {DENSITIES.map((d) => (
                    <MenuItem
                        key={d}
                        selected={density === d}
                        onClick={() => onPrefs({ density: d })}
                    >
                        {text[d]}
                    </MenuItem>
                ))}
                <Divider />
                <MenuItem
                    onClick={() => {
                        setSettings(null);
                        setKeyMapOpen(true);
                    }}
                >
                    <ListItemIcon>
                        <KeyboardIcon fontSize="small" />
                    </ListItemIcon>
                    {text.keyboardMap}
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        setSettings(null);
                        setTourOpen(true);
                    }}
                >
                    <ListItemIcon>
                        <TourIcon fontSize="small" />
                    </ListItemIcon>
                    {text.tour}
                </MenuItem>
            </Menu>
            <Box sx={{ display: "flex", flex: 1, minHeight: 0 }}>
                {!phone && (
                    <Rail
                        modules={MODULES}
                        activeModule={activeModule}
                        openCount={openCount}
                        language={language}
                        text={text}
                        onOpen={openModule}
                        onOpenInSplit={openInSplit}
                        onPreload={preloadModule}
                    />
                )}
                <GridPaletteProvider commands={gridCommands}>
                    <Box sx={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0 }}>
                        {!layout && (
                            <LinearProgress sx={{ flex: 1 }} aria-label={text.loadingModule} />
                        )}
                        {layout &&
                            panes.map((index, at) => (
                                <Box key={index} sx={{ display: "contents" }}>
                                    {at > 0 && (
                                        <PaneDivider
                                            ratio={layout.ratio}
                                            onRatio={(r) => update((l) => setRatio(l, r))}
                                            text={text}
                                        />
                                    )}
                                    <Pane
                                        index={index}
                                        layout={layout}
                                        modules={MODULES_BY_ID}
                                        language={language}
                                        text={text}
                                        workspace={workspace}
                                        focused={layout.focus === index}
                                        split={split}
                                        canSplit={!phone}
                                        grow={
                                            split
                                                ? index === 0
                                                    ? layout.ratio
                                                    : 1 - layout.ratio
                                                : 1
                                        }
                                        onActivate={control.activateView}
                                        onClose={(id) => update((l) => closeView(l, id), true)}
                                        onCloseOthers={(id) =>
                                            update((l) => closeOthers(l, id), true)
                                        }
                                        onDuplicate={(id) =>
                                            update((l) => duplicateView(l, id)[0], true)
                                        }
                                        onMove={(id) => update((l) => moveToOtherPane(l, id), true)}
                                        onToggleSplit={toggleSplit}
                                        onFocus={() => update((l) => focusPane(l, index))}
                                        onStateChange={control.setState}
                                    />
                                </Box>
                            ))}
                    </Box>
                </GridPaletteProvider>
            </Box>
            {phone ? (
                <BottomRail
                    modules={MODULES}
                    activeModule={activeModule}
                    language={language}
                    text={text}
                    onOpen={openModule}
                />
            ) : (
                <Stack
                    direction="row"
                    component="footer"
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI text that announces its changes
                    role="status"
                    aria-label={text.workspaceLabel}
                    sx={{
                        borderTop: 1,
                        borderColor: "divider",
                        px: 1.5,
                        py: 0.25,
                        gap: 2,
                        alignItems: "center",
                        typography: "caption",
                        color: "text.secondary",
                    }}
                >
                    <span>
                        {focusedModule ? moduleTitle(focusedModule, language) : ""}
                        {subject ? \` · \${subject}\` : ""}
                    </span>
                    <Box sx={{ flex: 1 }} />
                    <span data-testid="atlas-events">{\`\${text.events}: \${events.toLocaleString(tag)}\`}</span>
                    <span>{\`\${text.density}: \${text[density]}\`}</span>
                    {control.savedAt && (
                        <span>{\`\${text.savedAt} \${new Date(control.savedAt).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}\`}</span>
                    )}
                </Stack>
            )}
            <Palette
                open={paletteOpen}
                onClose={() => setPaletteOpen(false)}
                commands={commands}
                text={text}
            />
            <KeyMap
                open={keyMapOpen}
                onClose={() => setKeyMapOpen(false)}
                commands={commands}
                extra={keyExtras}
                text={text}
            />
            <NoticeToast notices={notices} text={text} onOpen={onOpenLink} />
            <Tour
                open={tourOpen && layout !== null}
                onClose={() => setTourOpen(false)}
                root={rootRef}
                text={text}
            />
        </Box>
    );
}
`;export{e as default};