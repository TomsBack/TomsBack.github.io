var e=`import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import DashboardIcon from "@mui/icons-material/SpaceDashboardOutlined";
import RestartIcon from "@mui/icons-material/RestartAlt";
import SaveIcon from "@mui/icons-material/SaveOutlined";
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    TextField,
    Tooltip,
} from "@mui/material";
import { useState, type JSX } from "react";
import type { AtlasLayout } from "./model";
import { listLayouts, type SavedLayout } from "./store";
import type { AtlasShellText } from "./text";

interface LayoutsProps {
    text: AtlasShellText;
    tag: string;
    onSave: (name: string) => void;
    onOpen: (saved: SavedLayout) => void;
    onDelete: (name: string) => void;
    onReset: () => void;
    /** Opens the save dialog from outside (palette, Alt+Shift+S). */
    saveOpen: boolean;
    onSaveOpenChange: (open: boolean) => void;
}

const tabCount = (layout: AtlasLayout) => layout.panes.reduce((n, p) => n + p.tabs.length, 0);

/** Named layouts: tabs, splits and every module's state, kept in IndexedDB. */
export function LayoutsMenu({
    text,
    tag,
    onSave,
    onOpen,
    onDelete,
    onReset,
    saveOpen,
    onSaveOpenChange,
}: LayoutsProps): JSX.Element {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [saved, setSaved] = useState<SavedLayout[] | null>(null);
    const [name, setName] = useState("");

    const openMenu = (el: HTMLElement) => {
        setAnchor(el);
        listLayouts()
            .then(setSaved)
            .catch(() => setSaved([]));
    };
    const close = () => setAnchor(null);
    const taken = saved?.some((l) => l.name === name.trim()) ?? false;

    return (
        <>
            <Tooltip title={text.layouts}>
                <IconButton
                    color="inherit"
                    aria-label={text.layouts}
                    aria-haspopup="menu"
                    data-tour="layouts"
                    onClick={(e) => openMenu(e.currentTarget)}
                >
                    <DashboardIcon />
                </IconButton>
            </Tooltip>
            <Menu
                anchorEl={anchor}
                open={anchor !== null}
                onClose={close}
                slotProps={{ list: { "aria-label": text.layouts, dense: true } }}
            >
                <MenuItem
                    onClick={() => {
                        close();
                        setName("");
                        onSaveOpenChange(true);
                    }}
                >
                    <ListItemIcon>
                        <SaveIcon fontSize="small" />
                    </ListItemIcon>
                    {text.saveLayout}
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        close();
                        onReset();
                    }}
                >
                    <ListItemIcon>
                        <RestartIcon fontSize="small" />
                    </ListItemIcon>
                    {text.resetWorkspace}
                </MenuItem>
                <Divider />
                {saved !== null && saved.length === 0 && (
                    <MenuItem disabled>{text.noLayouts}</MenuItem>
                )}
                {saved?.map((layout) => (
                    <MenuItem
                        key={layout.name}
                        onClick={() => {
                            close();
                            onOpen(layout);
                        }}
                        sx={{ pr: 1, minWidth: 280 }}
                    >
                        <ListItemText
                            primary={layout.name}
                            secondary={\`\${text.tabsCount(tabCount(layout.layout))} · \${new Date(
                                layout.savedAt,
                            ).toLocaleString(tag, { dateStyle: "short", timeStyle: "short" })}\`}
                        />
                        <IconButton
                            size="small"
                            edge="end"
                            aria-label={text.deleteLayout(layout.name)}
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(layout.name);
                                setSaved(
                                    (list) => list?.filter((l) => l.name !== layout.name) ?? null,
                                );
                            }}
                        >
                            <DeleteIcon fontSize="small" />
                        </IconButton>
                    </MenuItem>
                ))}
            </Menu>
            <Dialog
                open={saveOpen}
                onClose={() => onSaveOpenChange(false)}
                maxWidth="xs"
                fullWidth
                slotProps={{
                    paper: {
                        component: "form",
                        onSubmit: (e: React.FormEvent) => {
                            e.preventDefault();
                            if (!name.trim()) return;
                            onSave(name.trim());
                            onSaveOpenChange(false);
                        },
                    },
                    transition: {
                        onEnter: () => {
                            listLayouts()
                                .then(setSaved)
                                .catch(() => {});
                        },
                    },
                }}
            >
                <DialogTitle>{text.saveLayout}</DialogTitle>
                <DialogContent>
                    <TextField
                        // oxlint-disable-next-line jsx-a11y/no-autofocus -- the user just opened this
                        autoFocus
                        fullWidth
                        margin="dense"
                        label={text.layoutName}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        helperText={taken ? text.layoutReplaces : " "}
                        slotProps={{ htmlInput: { maxLength: 60 } }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => onSaveOpenChange(false)}>{text.cancel}</Button>
                    <Button type="submit" variant="contained" disabled={!name.trim()}>
                        {text.save}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
`;export{e as default};