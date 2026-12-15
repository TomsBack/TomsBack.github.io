var e=`import SearchIcon from "@mui/icons-material/Search";
import {
    Box,
    Dialog,
    InputAdornment,
    List,
    ListItemButton,
    ListItemIcon,
    ListSubheader,
    TextField,
    Typography,
} from "@mui/material";
import { Fragment, useId, useMemo, useRef, useState, type JSX, type ReactNode } from "react";
import { rankFuzzy } from "./fuzzy";
import { ariaShortcut } from "./shortcuts";
import type { AtlasShellText } from "./text";

export interface ShellCommand {
    readonly id: string;
    readonly label: string;
    readonly section: string;
    readonly keywords?: string;
    readonly shortcut?: string;
    readonly icon?: ReactNode;
    readonly run: () => void;
}

const RECENT_KEY = "meridian-atlas-palette-recent";
const MAX_SHOWN = 80;

const readRecent = (): string[] => {
    try {
        const ids = JSON.parse(globalThis.localStorage?.getItem(RECENT_KEY) ?? "[]") as unknown;
        return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
    } catch {
        return [];
    }
};

const remember = (id: string) => {
    try {
        const ids = [id, ...readRecent().filter((x) => x !== id)].slice(0, 5);
        globalThis.localStorage?.setItem(RECENT_KEY, JSON.stringify(ids));
    } catch {
        // A full quota: recents are not kept.
    }
};

function Marked({ text, marks }: { text: string; marks: readonly number[] }): JSX.Element {
    if (marks.length === 0) return <>{text}</>;
    const set = new Set(marks);
    return (
        <>
            {[...text].map((ch, i) =>
                set.has(i) ? (
                    <Box
                        component="mark"
                        key={i}
                        sx={{ bgcolor: "transparent", color: "primary.main", fontWeight: 700 }}
                    >
                        {ch}
                    </Box>
                ) : (
                    <Fragment key={i}>{ch}</Fragment>
                ),
            )}
        </>
    );
}

interface PaletteProps {
    open: boolean;
    onClose: () => void;
    commands: readonly ShellCommand[];
    text: AtlasShellText;
}

/** The workspace's Ctrl+K palette: every shell and module command, recent ones first. */
export function Palette({ open, onClose, commands, text }: PaletteProps): JSX.Element {
    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="sm"
            slotProps={{ paper: { sx: { alignSelf: "flex-start", mt: "10vh" } } }}
        >
            {open && <PaletteBody commands={commands} text={text} onClose={onClose} />}
        </Dialog>
    );
}

function PaletteBody({ commands, text, onClose }: Omit<PaletteProps, "open">): JSX.Element {
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);
    const [recent] = useState(readRecent);
    const id = useId();
    const listRef = useRef<HTMLUListElement>(null);

    const rows = useMemo(() => {
        if (!query.trim()) {
            const byId = new Map(commands.map((c) => [c.id, c]));
            const first = recent.map((r) => byId.get(r)).filter((c) => c !== undefined);
            const firstIds = new Set(first.map((c) => c.id));
            return [
                ...first.map((c) => ({
                    command: c,
                    section: text.recent,
                    marks: [] as readonly number[],
                })),
                ...commands
                    .filter((c) => !firstIds.has(c.id))
                    .map((c) => ({
                        command: c,
                        section: c.section,
                        marks: [] as readonly number[],
                    })),
            ];
        }
        return rankFuzzy(
            query,
            commands,
            (c) => c.label,
            (c) => \`\${c.keywords ?? ""} \${c.section}\`,
        )
            .slice(0, MAX_SHOWN)
            .map(({ item, marks }) => ({ command: item, section: item.section, marks }));
    }, [commands, query, recent, text.recent]);

    // Sections keep the order of their first row.
    const sections = useMemo(() => {
        const out = new Map<string, { row: (typeof rows)[number]; index: number }[]>();
        rows.forEach((row, index) => {
            let list = out.get(row.section);
            if (!list) out.set(row.section, (list = []));
            list.push({ row, index });
        });
        return [...out];
    }, [rows]);
    // Rows in screen order: grouping can move a row away from its rank.
    const order = useMemo(
        () => sections.flatMap(([, list]) => list.map((x) => x.index)),
        [sections],
    );
    const at = Math.min(active, Math.max(0, order.length - 1));
    const activeIndex = order[at];

    const run = (command: ShellCommand) => {
        remember(command.id);
        onClose();
        // After the dialog gave focus back.
        requestAnimationFrame(() => command.run());
    };

    const move = (step: number) => {
        const next = Math.max(0, Math.min(order.length - 1, at + step));
        setActive(next);
        listRef.current
            ?.querySelector(\`#\${CSS.escape(\`\${id}-\${order[next]}\`)}\`)
            ?.scrollIntoView({ block: "nearest" });
    };

    return (
        <Box
            onKeyDown={(e) => {
                if (e.key === "ArrowDown") move(1);
                else if (e.key === "ArrowUp") move(-1);
                else if (e.key === "PageDown") move(10);
                else if (e.key === "PageUp") move(-10);
                else if (e.key === "Enter" && activeIndex !== undefined)
                    run(rows[activeIndex].command);
                else return;
                e.preventDefault();
            }}
        >
            <TextField
                // oxlint-disable-next-line jsx-a11y/no-autofocus -- the user just opened this
                autoFocus
                fullWidth
                value={query}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                }}
                placeholder={text.commands}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon />
                            </InputAdornment>
                        ),
                    },
                    htmlInput: {
                        role: "combobox",
                        "aria-label": text.paletteLabel,
                        "aria-expanded": true,
                        "aria-controls": \`\${id}-list\`,
                        "aria-activedescendant":
                            activeIndex === undefined ? undefined : \`\${id}-\${activeIndex}\`,
                        "aria-autocomplete": "list",
                    },
                }}
                sx={{ "& fieldset": { border: 0 }, borderBottom: 1, borderColor: "divider" }}
            />
            <List
                ref={listRef}
                id={\`\${id}-list\`}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI List as the combobox's popup
                role="listbox"
                aria-label={text.commands}
                dense
                sx={{ maxHeight: "55vh", overflow: "auto", py: 0 }}
            >
                {rows.length === 0 && (
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI text that announces its changes
                    <Typography sx={{ p: 2 }} color="text.secondary" role="status">
                        {text.paletteEmpty}
                    </Typography>
                )}
                {sections.map(([section, list]) => (
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a labelled section of the listbox
                    <li key={section} role="group" aria-label={section}>
                        <ul style={{ padding: 0 }}>
                            <ListSubheader sx={{ lineHeight: "32px" }} role="presentation">
                                {section}
                            </ListSubheader>
                            {list.map(({ row, index }) => (
                                <ListItemButton
                                    key={\`\${section}-\${row.command.id}\`}
                                    id={\`\${id}-\${index}\`}
                                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- MUI ListItemButton as a listbox option
                                    role="option"
                                    aria-selected={index === activeIndex}
                                    aria-keyshortcuts={
                                        row.command.shortcut
                                            ? ariaShortcut(row.command.shortcut)
                                            : undefined
                                    }
                                    selected={index === activeIndex}
                                    tabIndex={-1}
                                    onMouseMove={() => {
                                        const pos = order.indexOf(index);
                                        if (pos !== at) setActive(pos);
                                    }}
                                    onClick={() => run(row.command)}
                                >
                                    {row.command.icon && (
                                        <ListItemIcon sx={{ minWidth: 36 }}>
                                            {row.command.icon}
                                        </ListItemIcon>
                                    )}
                                    <Typography variant="body2" sx={{ flex: 1 }}>
                                        <Marked text={row.command.label} marks={row.marks} />
                                    </Typography>
                                    {row.command.shortcut && (
                                        <Typography
                                            component="kbd"
                                            variant="caption"
                                            color="text.secondary"
                                            sx={{ fontFamily: "monospace", ml: 2 }}
                                        >
                                            {row.command.shortcut}
                                        </Typography>
                                    )}
                                </ListItemButton>
                            ))}
                        </ul>
                    </li>
                ))}
            </List>
        </Box>
    );
}
`;export{e as default};