var e=`import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Stack,
    TextField,
} from "@mui/material";
import { useState, type JSX } from "react";

import type { StudioText } from "./text";
import type { SheetVersion } from "./versions";

export type VersionPick = number | "current";

export interface CompareDialogProps {
    readonly open: boolean;
    readonly versions: readonly SheetVersion[];
    readonly text: StudioText;
    readonly onClose: () => void;
    readonly onCompare: (from: VersionPick, to: VersionPick) => void;
}

export const versionLabel = (text: StudioText, pick: VersionPick): string =>
    pick === "current" ? text.current : pick === 0 ? text.original : text.versionName(pick);

/** Picks two versions of the sheet; the newest saved one against the sheet as it is now by default. */
export default function CompareDialog({
    open,
    versions,
    text,
    onClose,
    onCompare,
}: CompareDialogProps): JSX.Element {
    const picks: VersionPick[] = [...versions.map((v) => v.index), "current"];
    const [from, setFrom] = useState<VersionPick>(0);
    const [to, setTo] = useState<VersionPick>("current");
    const options = picks.map((p) => (
        <MenuItem key={String(p)} value={String(p)}>
            {versionLabel(text, p)}
        </MenuItem>
    ));
    const parse = (value: string): VersionPick => (value === "current" ? "current" : Number(value));
    return (
        <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle>{text.compare}</DialogTitle>
            <DialogContent>
                <Stack useFlexGap sx={{ gap: 2, pt: 1 }}>
                    <TextField
                        select
                        size="small"
                        label={text.before}
                        value={String(from)}
                        onChange={(e) => setFrom(parse(e.target.value))}
                    >
                        {options}
                    </TextField>
                    <TextField
                        select
                        size="small"
                        label={text.after}
                        value={String(to)}
                        onChange={(e) => setTo(parse(e.target.value))}
                    >
                        {options}
                    </TextField>
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{text.cancel}</Button>
                <Button
                    variant="contained"
                    disabled={from === to}
                    onClick={() => {
                        onCompare(from, to);
                        onClose();
                    }}
                >
                    {text.compare}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
`;export{e as default};