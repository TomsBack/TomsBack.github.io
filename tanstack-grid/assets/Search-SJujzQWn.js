var e=`import SearchIcon from "@mui/icons-material/Search";
import {
    Box,
    CircularProgress,
    ClickAwayListener,
    InputAdornment,
    InputBase,
    List,
    ListItemButton,
    ListItemText,
    ListSubheader,
    Paper,
    Popper,
    Stack,
    Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useEffect, useId, useMemo, useState, type JSX, type Ref } from "react";
import type { AtlasLink, AtlasModule, AtlasSearchHit } from "../contract";
import type { AtlasLanguage } from "./language";
import { moduleTitle, type AtlasShellText } from "./text";

const DEBOUNCE_MS = 150;
const MIN_LENGTH = 2;

interface ModuleResult {
    readonly status: "loading" | "done" | "error";
    readonly hits: readonly AtlasSearchHit[];
}

interface SearchProps {
    modules: readonly AtlasModule[];
    language: AtlasLanguage;
    text: AtlasShellText;
    onOpen: (link: AtlasLink) => void;
    inputRef: Ref<HTMLInputElement>;
    /** Full width, for the phone's search row. */
    wide?: boolean;
    autoFocus?: boolean;
    onDone?: () => void;
}

/** Asks every module's \`search\` at once; a new query aborts the last. Results group by module. */
export function GlobalSearch({
    modules,
    language,
    text,
    onOpen,
    inputRef,
    wide,
    autoFocus,
    onDone,
}: SearchProps): JSX.Element {
    const searchable = useMemo(() => modules.filter((m) => m.search), [modules]);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<ReadonlyMap<string, ModuleResult>>(new Map());
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
    const id = useId();

    useEffect(() => {
        const q = query.trim();
        if (q.length < MIN_LENGTH) return;
        const controller = new AbortController();
        const timer = setTimeout(() => {
            setResults(new Map(searchable.map((m) => [m.id, { status: "loading", hits: [] }])));
            for (const m of searchable) {
                m.search!(q, controller.signal).then(
                    (hits) => {
                        if (controller.signal.aborted) return;
                        setResults((r) => new Map(r).set(m.id, { status: "done", hits }));
                    },
                    () => {
                        if (controller.signal.aborted) return;
                        setResults((r) => new Map(r).set(m.id, { status: "error", hits: [] }));
                    },
                );
            }
        }, DEBOUNCE_MS);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query, searchable]);

    const long = query.trim().length >= MIN_LENGTH;
    const groups = (long ? searchable : [])
        .map((m) => ({ module: m, result: results.get(m.id) }))
        .filter(
            (g): g is { module: AtlasModule; result: ModuleResult } =>
                g.result !== undefined && (g.result.status !== "done" || g.result.hits.length > 0),
        );
    const flat = groups.flatMap((g) => g.result.hits.map((hit) => ({ hit, module: g.module })));
    const at = Math.min(active, Math.max(0, flat.length - 1));
    const loading = groups.some((g) => g.result.status === "loading");
    const showing = open && long;

    const choose = (link: AtlasLink) => {
        setOpen(false);
        setQuery("");
        onOpen(link);
        onDone?.();
    };

    return (
        <ClickAwayListener onClickAway={() => setOpen(false)}>
            <Box
                ref={setAnchor}
                sx={{ position: "relative", width: wide ? "100%" : { sm: 260, md: 360 } }}
            >
                <InputBase
                    inputRef={inputRef}
                    // oxlint-disable-next-line jsx-a11y/no-autofocus -- the user just opened this
                    autoFocus={autoFocus}
                    value={query}
                    placeholder={text.searchPlaceholder}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setActive(0);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowDown") setActive(Math.min(flat.length - 1, at + 1));
                        else if (e.key === "ArrowUp") setActive(Math.max(0, at - 1));
                        else if (e.key === "Enter" && flat[at]) choose(flat[at].hit.link);
                        else if (e.key === "Escape") {
                            setOpen(false);
                            if (!query) (e.target as HTMLElement).blur();
                            setQuery("");
                            onDone?.();
                        } else return;
                        e.preventDefault();
                    }}
                    startAdornment={
                        <InputAdornment position="start" sx={{ color: "inherit", ml: 1 }}>
                            {loading ? (
                                <CircularProgress size={18} color="inherit" />
                            ) : (
                                <SearchIcon fontSize="small" />
                            )}
                        </InputAdornment>
                    }
                    endAdornment={
                        !query && !wide ? (
                            <Typography
                                component="kbd"
                                variant="caption"
                                sx={{
                                    mr: 1,
                                    px: 0.75,
                                    border: 1,
                                    borderColor: "currentColor",
                                    borderRadius: 1,
                                    opacity: 0.7,
                                }}
                            >
                                /
                            </Typography>
                        ) : undefined
                    }
                    inputProps={{
                        role: "combobox",
                        "aria-label": text.searchLabel,
                        "aria-expanded": showing,
                        "aria-controls": \`\${id}-results\`,
                        "aria-autocomplete": "list",
                        "aria-activedescendant": showing && flat[at] ? \`\${id}-\${at}\` : undefined,
                        "data-tour": "search",
                    }}
                    sx={(t) => ({
                        width: "100%",
                        color: "inherit",
                        borderRadius: 1,
                        bgcolor: alpha(t.palette.common.white, 0.15),
                        "&:hover": { bgcolor: alpha(t.palette.common.white, 0.22) },
                        "& input": { py: 0.75 },
                    })}
                />
                <Popper
                    open={showing}
                    anchorEl={anchor}
                    placement="bottom-start"
                    sx={{
                        zIndex: (t) => t.zIndex.modal,
                        width: anchor?.offsetWidth ?? 360,
                        minWidth: 320,
                    }}
                >
                    <Paper elevation={8} sx={{ maxHeight: "60vh", overflow: "auto", mt: 0.5 }}>
                        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI List as the combobox's popup */}
                        <List id={\`\${id}-results\`} role="listbox" aria-label={text.search} dense>
                            {groups.length === 0 && !loading && (
                                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI text that announces its changes
                                <Typography sx={{ p: 2 }} color="text.secondary" role="status">
                                    {text.noResults}
                                </Typography>
                            )}
                            {groups.map(({ module, result }) => {
                                const Icon = module.icon;
                                const title = moduleTitle(module, language);
                                return (
                                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a labelled section of the listbox
                                    <li key={module.id} role="group" aria-label={title}>
                                        <ul style={{ padding: 0 }}>
                                            <ListSubheader
                                                role="presentation"
                                                sx={{ lineHeight: "32px" }}
                                            >
                                                <Stack
                                                    direction="row"
                                                    sx={{ alignItems: "center", gap: 1 }}
                                                >
                                                    <Icon fontSize="small" />
                                                    {title}
                                                    {result.status === "loading" && (
                                                        <CircularProgress
                                                            size={12}
                                                            aria-label={text.searching}
                                                        />
                                                    )}
                                                    {result.status === "error" && (
                                                        <Typography variant="caption" color="error">
                                                            {text.searchFailed}
                                                        </Typography>
                                                    )}
                                                </Stack>
                                            </ListSubheader>
                                            {result.hits.map((hit, i) => {
                                                const index = flat.findIndex((f) => f.hit === hit);
                                                return (
                                                    <ListItemButton
                                                        key={\`\${module.id}-\${i}\`}
                                                        id={\`\${id}-\${index}\`}
                                                        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI ListItemButton as a listbox option
                                                        role="option"
                                                        aria-selected={index === at}
                                                        selected={index === at}
                                                        tabIndex={-1}
                                                        onMouseDown={(e) => e.preventDefault()}
                                                        onClick={() => choose(hit.link)}
                                                    >
                                                        <ListItemText
                                                            primary={hit.title}
                                                            secondary={hit.subtitle}
                                                            slotProps={{
                                                                primary: { noWrap: false },
                                                            }}
                                                        />
                                                    </ListItemButton>
                                                );
                                            })}
                                        </ul>
                                    </li>
                                );
                            })}
                        </List>
                    </Paper>
                </Popper>
            </Box>
        </ClickAwayListener>
    );
}
`;export{e as default};