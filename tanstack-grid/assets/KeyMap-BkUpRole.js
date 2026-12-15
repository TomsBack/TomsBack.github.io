var e=`import {
    Dialog,
    DialogContent,
    DialogTitle,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import type { JSX } from "react";
import type { ShellCommand } from "./Palette";
import type { AtlasShellText } from "./text";

interface KeyMapProps {
    open: boolean;
    onClose: () => void;
    commands: readonly ShellCommand[];
    /** Keys the shell handles that are no commands: browser Back, the rail's clicks. */
    extra: readonly { keys: string; action: string; section: string }[];
    text: AtlasShellText;
}

/** Every shortcut of the workspace and its modules, by section. */
export function KeyMap({ open, onClose, commands, extra, text }: KeyMapProps): JSX.Element {
    const rows = [
        ...extra,
        ...commands
            .filter((c) => c.shortcut)
            .map((c) => ({ keys: c.shortcut!, action: c.label, section: c.section })),
    ];
    const sections = [...new Set(rows.map((r) => r.section))];
    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth scroll="paper">
            <DialogTitle>{text.keyboardMap}</DialogTitle>
            <DialogContent dividers>
                {sections.map((section) => (
                    <Table key={section} size="small" aria-label={section} sx={{ mb: 2 }}>
                        <TableHead>
                            <TableRow>
                                <TableCell colSpan={2}>
                                    <Typography variant="subtitle2" component="h3">
                                        {section}
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows
                                .filter((r) => r.section === section)
                                .map((r) => (
                                    <TableRow key={\`\${r.keys}-\${r.action}\`}>
                                        <TableCell sx={{ width: "40%" }}>
                                            <Typography
                                                component="kbd"
                                                variant="body2"
                                                sx={{ fontFamily: "monospace" }}
                                            >
                                                {r.keys}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>{r.action}</TableCell>
                                    </TableRow>
                                ))}
                        </TableBody>
                    </Table>
                ))}
            </DialogContent>
        </Dialog>
    );
}
`;export{e as default};