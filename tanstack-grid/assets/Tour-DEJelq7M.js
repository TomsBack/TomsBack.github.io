var e=`import {
    Box,
    Button,
    Paper,
    Popper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableRow,
    Typography,
} from "@mui/material";
import { useEffect, useState, type JSX, type RefObject } from "react";
import type { AtlasShellText } from "./text";

const DONE_KEY = "meridian-atlas-tour-done";

export const tourDone = (): boolean => {
    try {
        return globalThis.localStorage?.getItem(DONE_KEY) === "1";
    } catch {
        return true;
    }
};

const markDone = () => {
    try {
        globalThis.localStorage?.setItem(DONE_KEY, "1");
    } catch {
        // Private mode: the tour shows again next time.
    }
};

interface Step {
    /** \`data-tour\` of the shell element the step points at. */
    readonly target: string;
    readonly title: string;
    /** Control and result rows. */
    readonly rows: readonly (readonly [string, string])[];
}

const steps = (t: AtlasShellText): Step[] => [
    {
        target: "rail",
        title: t.tourModulesTitle,
        rows: [
            [t.keyClick, t.keyOpenModule],
            [t.keyCtrlClick, t.newTab],
            [t.keyAnyKey, t.moduleByNumber],
        ],
    },
    {
        target: "tabs",
        title: t.tourTabsTitle,
        rows: [
            [t.keyMiddleClick, t.closeTab],
            [t.keyRightClick, t.tabMenu],
            ["Alt+\\\\", t.split],
        ],
    },
    {
        target: "search",
        title: t.tourSearchTitle,
        rows: [
            ["/", t.searchFocus],
            ["Enter", t.firstResult],
        ],
    },
    {
        target: "palette",
        title: t.tourCommandsTitle,
        rows: [
            ["Ctrl+K", t.commands],
            ["?", t.keyboardMap],
        ],
    },
    {
        target: "layouts",
        title: t.tourLayoutsTitle,
        rows: [[t.tourLayoutsRow, t.tourLayoutsValue]],
    },
];

interface TourProps {
    open: boolean;
    onClose: () => void;
    root: RefObject<HTMLElement | null>;
    text: AtlasShellText;
}

/** A short first-visit tour over the shell's own controls. */
export function Tour({ open, onClose, root, text }: TourProps): JSX.Element | null {
    const [at, setAt] = useState(0);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const list = steps(text);
    const step = list[Math.min(at, list.length - 1)];

    useEffect(() => {
        if (!open) return;
        // The target is one of the shell's own elements; a phone layout may hide some.
        const el = root.current?.querySelector<HTMLElement>(\`[data-tour="\${step.target}"]\`);
        // oxlint-disable-next-line react/set-state-in-effect -- the anchor exists only after commit
        setAnchor(el && el.offsetParent !== null ? el : null);
    }, [open, step.target, root]);

    if (!open) return null;
    const finish = () => {
        markDone();
        setAt(0);
        onClose();
    };
    const last = at === list.length - 1;
    return (
        <Popper
            open
            anchorEl={anchor ?? root.current}
            placement={anchor ? "bottom-start" : "top"}
            sx={{ zIndex: (t) => t.zIndex.modal + 1, maxWidth: 360 }}
            modifiers={[{ name: "offset", options: { offset: [0, 8] } }]}
        >
            <Paper
                elevation={12}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a MUI Paper in a Popper, not a native dialog
                role="dialog"
                aria-label={\`\${text.tour}: \${step.title}\`}
                sx={{ p: 2, border: 2, borderColor: "primary.main" }}
                onKeyDown={(e) => e.key === "Escape" && finish()}
            >
                <Stack direction="row" sx={{ alignItems: "baseline", gap: 1, mb: 1 }}>
                    <Typography
                        variant="subtitle1"
                        component="h2"
                        sx={{ fontWeight: 600, flex: 1 }}
                    >
                        {step.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        {text.tourStep(at + 1, list.length)}
                    </Typography>
                </Stack>
                <Table size="small">
                    <TableBody>
                        {step.rows.map(([key, result]) => (
                            <TableRow key={key}>
                                <TableCell sx={{ pl: 0, whiteSpace: "nowrap" }}>
                                    <Typography
                                        component="kbd"
                                        variant="body2"
                                        sx={{ fontFamily: "monospace" }}
                                    >
                                        {key}
                                    </Typography>
                                </TableCell>
                                <TableCell sx={{ pr: 0 }}>{result}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                <Box sx={{ display: "flex", gap: 1, mt: 1.5 }}>
                    <Button size="small" onClick={finish}>
                        {text.tourSkip}
                    </Button>
                    <Box sx={{ flex: 1 }} />
                    <Button size="small" disabled={at === 0} onClick={() => setAt(at - 1)}>
                        {text.tourBack}
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        autoFocus
                        onClick={() => (last ? finish() : setAt(at + 1))}
                    >
                        {last ? text.tourDone : text.tourNext}
                    </Button>
                </Box>
            </Paper>
        </Popper>
    );
}
`;export{e as default};