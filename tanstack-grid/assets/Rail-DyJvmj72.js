var e=`import MoreIcon from "@mui/icons-material/MoreHoriz";
import {
    Badge,
    BottomNavigation,
    BottomNavigationAction,
    Box,
    ButtonBase,
    ListItemIcon,
    Menu,
    MenuItem,
    Paper,
    Tooltip,
    Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState, type JSX, type MouseEvent } from "react";
import type { AtlasModule } from "../contract";
import { type AtlasLanguage, textIn } from "./language";
import { moduleTitle, type AtlasShellText } from "./text";

interface RailProps {
    modules: readonly AtlasModule[];
    /** Module of the focused view. */
    activeModule: string | null;
    /** Open views per module. */
    openCount: ReadonlyMap<string, number>;
    language: AtlasLanguage;
    text: AtlasShellText;
    onOpen: (module: string, newTab: boolean) => void;
    onOpenInSplit: (module: string) => void;
    onPreload: (module: string) => void;
}

const newTabClick = (e: MouseEvent) => e.ctrlKey || e.metaKey || e.button === 1;

/** The navigator: one button per module, Ctrl+click or a middle click for a new tab. */
export function Rail({
    modules,
    activeModule,
    openCount,
    language,
    text,
    onOpen,
    onOpenInSplit,
    onPreload,
}: RailProps): JSX.Element {
    const [menu, setMenu] = useState<{ el: HTMLElement; module: string } | null>(null);
    return (
        <Box
            component="nav"
            aria-label={text.modules}
            data-tour="rail"
            sx={{
                width: 84,
                flexShrink: 0,
                borderRight: 1,
                borderColor: "divider",
                overflowY: "auto",
                py: 1,
                bgcolor: (t) =>
                    t.palette.mode === "dark"
                        ? "background.default"
                        : alpha(t.palette.primary.main, 0.04),
            }}
        >
            {modules.map((m, i) => {
                const Icon = m.icon;
                const title = moduleTitle(m, language);
                const active = m.id === activeModule;
                const count = openCount.get(m.id) ?? 0;
                return (
                    <Tooltip
                        key={m.id}
                        title={textIn(m.description, language)}
                        placement="right"
                        describeChild
                    >
                        <ButtonBase
                            aria-current={active ? "page" : undefined}
                            aria-keyshortcuts={i < 9 ? \`Alt+\${i + 1}\` : undefined}
                            onMouseEnter={() => onPreload(m.id)}
                            onFocus={() => onPreload(m.id)}
                            onClick={(e) => onOpen(m.id, newTabClick(e))}
                            onAuxClick={(e) => {
                                if (e.button === 1) onOpen(m.id, true);
                            }}
                            onContextMenu={(e) => {
                                e.preventDefault();
                                setMenu({ el: e.currentTarget, module: m.id });
                            }}
                            sx={{
                                display: "flex",
                                flexDirection: "column",
                                width: "100%",
                                py: 1,
                                gap: 0.5,
                                color: active ? "primary.main" : "text.secondary",
                                "&:hover": { color: "text.primary" },
                                "&.Mui-focusVisible": {
                                    outline: 2,
                                    outlineColor: "primary.main",
                                    outlineOffset: -2,
                                },
                            }}
                        >
                            <Box
                                sx={{
                                    px: 2,
                                    py: 0.5,
                                    borderRadius: 4,
                                    display: "flex",
                                    bgcolor: (t) =>
                                        active
                                            ? alpha(t.palette.primary.main, 0.16)
                                            : "transparent",
                                }}
                            >
                                <Badge badgeContent={count > 1 ? count : 0} color="primary">
                                    <Icon />
                                </Badge>
                            </Box>
                            <Typography
                                variant="caption"
                                sx={{
                                    fontWeight: active ? 600 : 400,
                                    lineHeight: 1.2,
                                    textAlign: "center",
                                    px: 0.5,
                                }}
                            >
                                {title}
                            </Typography>
                        </ButtonBase>
                    </Tooltip>
                );
            })}
            <Menu anchorEl={menu?.el} open={menu !== null} onClose={() => setMenu(null)}>
                <MenuItem
                    onClick={() => {
                        if (menu) onOpen(menu.module, true);
                        setMenu(null);
                    }}
                >
                    {text.newTab}
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        if (menu) onOpenInSplit(menu.module);
                        setMenu(null);
                    }}
                >
                    {text.openInSplit}
                </MenuItem>
            </Menu>
        </Box>
    );
}

const BOTTOM_SLOTS = 4;

/** The phone's navigator: the first modules, the rest under More. */
export function BottomRail({
    modules,
    activeModule,
    language,
    text,
    onOpen,
}: Pick<RailProps, "modules" | "activeModule" | "language" | "text" | "onOpen">): JSX.Element {
    const [more, setMore] = useState<HTMLElement | null>(null);
    const shown = modules.slice(0, BOTTOM_SLOTS);
    const rest = modules.slice(BOTTOM_SLOTS);
    const value = shown.some((m) => m.id === activeModule)
        ? activeModule
        : rest.length
          ? "more"
          : null;
    return (
        <Paper square elevation={3} component="nav" aria-label={text.modules} data-tour="rail">
            <BottomNavigation
                showLabels
                value={value}
                onChange={(e, next: string) => {
                    if (next === "more") setMore(e.currentTarget as HTMLElement);
                    else onOpen(next, false);
                }}
            >
                {shown.map((m) => {
                    const Icon = m.icon;
                    return (
                        <BottomNavigationAction
                            key={m.id}
                            value={m.id}
                            label={moduleTitle(m, language)}
                            icon={<Icon />}
                            sx={{ minWidth: 0, px: 0.5 }}
                        />
                    );
                })}
                {rest.length > 0 && (
                    <BottomNavigationAction
                        value="more"
                        label={text.more}
                        icon={<MoreIcon />}
                        sx={{ minWidth: 0 }}
                    />
                )}
            </BottomNavigation>
            <Menu anchorEl={more} open={more !== null} onClose={() => setMore(null)}>
                {rest.map((m) => {
                    const Icon = m.icon;
                    return (
                        <MenuItem
                            key={m.id}
                            selected={m.id === activeModule}
                            onClick={() => {
                                setMore(null);
                                onOpen(m.id, false);
                            }}
                        >
                            <ListItemIcon>
                                <Icon fontSize="small" />
                            </ListItemIcon>
                            {moduleTitle(m, language)}
                        </MenuItem>
                    );
                })}
            </Menu>
        </Paper>
    );
}
`;export{e as default};