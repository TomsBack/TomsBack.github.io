var e=`import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    List,
    ListItem,
    ListItemText,
} from "@mui/material";
import { useState, type JSX } from "react";

import type { ConflictChoice } from "./fileOps";
import { FilePreview } from "./preview";
import type { FileItem } from "./files";

export interface ConflictAsk {
    names: string[];
    folder: string;
    run: (choice: ConflictChoice) => void;
}

const SHOWN_NAMES = 5;

/** Names the target already has: replace them, keep both, or skip. */
export function ConflictDialog({
    ask,
    onClose,
}: {
    ask: ConflictAsk | null;
    onClose: () => void;
}): JSX.Element {
    // The closing dialog keeps its text.
    const [shown, setShown] = useState(ask);
    if (ask && ask !== shown) setShown(ask);
    const choose = (choice: ConflictChoice) => {
        ask?.run(choice);
        onClose();
    };
    const names = shown?.names ?? [];
    return (
        <Dialog open={!!ask} onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle>
                {names.length === 1
                    ? \`Name taken in \${shown?.folder}\`
                    : \`\${names.length} names taken in \${shown?.folder}\`}
            </DialogTitle>
            <DialogContent dividers>
                <List dense disablePadding>
                    {names.slice(0, SHOWN_NAMES).map((name) => (
                        <ListItem key={name} disableGutters>
                            <ListItemText primary={name} />
                        </ListItem>
                    ))}
                    {names.length > SHOWN_NAMES && (
                        <ListItem disableGutters>
                            <ListItemText secondary={\`\${names.length - SHOWN_NAMES} more\`} />
                        </ListItem>
                    )}
                </List>
            </DialogContent>
            <DialogActions>
                <Button onClick={() => choose("skip")}>Skip</Button>
                <Button onClick={() => choose("keep")}>Keep both</Button>
                <Button variant="contained" onClick={() => choose("replace")}>
                    Replace
                </Button>
            </DialogActions>
        </Dialog>
    );
}

/** Shift+Delete and deletes in the Trash ask first: they skip the Trash. */
export function DeleteDialog({
    items,
    onConfirm,
    onClose,
}: {
    items: readonly FileItem[] | null;
    onConfirm: () => void;
    onClose: () => void;
}): JSX.Element {
    const [shown, setShown] = useState(items);
    if (items && items !== shown) setShown(items);
    const count = shown?.length ?? 0;
    return (
        <Dialog open={!!items} onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle>
                {count === 1 ? \`Delete \${shown![0].name} forever\` : \`Delete \${count} items forever\`}
            </DialogTitle>
            <DialogActions>
                {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- Enter must never delete for good */}
                <Button onClick={onClose} autoFocus>
                    Cancel
                </Button>
                <Button
                    color="error"
                    variant="contained"
                    onClick={() => {
                        onConfirm();
                        onClose();
                    }}
                >
                    Delete
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export function PreviewDialog({
    item,
    onClose,
}: {
    item: FileItem | undefined;
    onClose: () => void;
}): JSX.Element {
    return (
        <Dialog open={!!item} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>{item?.name}</DialogTitle>
            <DialogContent>{item && <FilePreview item={item} />}</DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Close</Button>
            </DialogActions>
        </Dialog>
    );
}
`;export{e as default};