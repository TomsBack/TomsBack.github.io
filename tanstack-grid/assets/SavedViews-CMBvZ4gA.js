var e=`import BookmarkAddOutlined from "@mui/icons-material/BookmarkAddOutlined";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import ViewListOutlined from "@mui/icons-material/ViewListOutlined";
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
    ListSubheader,
    Menu,
    MenuItem,
    TextField,
} from "@mui/material";
import { useState, type JSX } from "react";

import type { AtlasNotice } from "../../contract";
import type { OrdersWords } from "./i18n";
import {
    BUILT_IN_VIEWS,
    readSavedViews,
    viewName,
    writeSavedViews,
    type OrdersView,
    type ViewState,
} from "./views";

interface Props {
    words: OrdersWords;
    current: string;
    onApply: (view: OrdersView) => void;
    /** The grid's view slices now. */
    capture: () => ViewState;
    notify: (notice: AtlasNotice) => void;
}

/** A menu of built-in and saved views, and a dialog that saves the grid's current one. */
export default function SavedViews({
    words,
    current,
    onApply,
    capture,
    notify,
}: Props): JSX.Element {
    const { t } = words;
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [saved, setSaved] = useState<OrdersView[]>(readSavedViews);
    const [naming, setNaming] = useState(false);
    const [name, setName] = useState("");

    const all = [...BUILT_IN_VIEWS, ...saved];
    const active = all.find((v) => v.id === current);

    const apply = (view: OrdersView) => {
        setAnchor(null);
        onApply(view);
    };
    const remove = (id: string) => {
        const next = saved.filter((v) => v.id !== id);
        setSaved(next);
        writeSavedViews(next);
    };
    const save = () => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const { sorting, columnFilters, grouping, columnVisibility, columnOrder } = capture();
        const view: OrdersView = {
            id: \`saved-\${Date.now().toString(36)}\`,
            name: trimmed,
            state: { sorting, columnFilters, grouping, columnVisibility, columnOrder },
        };
        const next = [...saved.filter((v) => v.name !== trimmed), view];
        setSaved(next);
        writeSavedViews(next);
        setNaming(false);
        setName("");
        onApply(view);
        notify({ text: words.f("viewSaved", { name: trimmed }), tone: "success" });
    };

    return (
        <>
            <Button
                size="small"
                variant="outlined"
                startIcon={<ViewListOutlined />}
                endIcon={<ExpandMoreOutlined />}
                aria-haspopup="menu"
                onClick={(e) => setAnchor(e.currentTarget)}
            >
                {active ? viewName(active, t) : t.views}
            </Button>
            <Menu
                open={anchor !== null}
                anchorEl={anchor}
                onClose={() => setAnchor(null)}
                slotProps={{ list: { dense: true, "aria-label": t.views } }}
            >
                <ListSubheader>{t.builtInViews}</ListSubheader>
                {BUILT_IN_VIEWS.map((v) => (
                    <MenuItem key={v.id} selected={v.id === current} onClick={() => apply(v)}>
                        <ListItemIcon>
                            {v.id === current && <CheckOutlined fontSize="small" />}
                        </ListItemIcon>
                        <ListItemText>{viewName(v, t)}</ListItemText>
                    </MenuItem>
                ))}
                {saved.length > 0 && <ListSubheader>{t.myViews}</ListSubheader>}
                {saved.map((v) => (
                    <MenuItem key={v.id} selected={v.id === current} onClick={() => apply(v)}>
                        <ListItemIcon>
                            {v.id === current && <CheckOutlined fontSize="small" />}
                        </ListItemIcon>
                        <ListItemText>{viewName(v, t)}</ListItemText>
                        <IconButton
                            size="small"
                            edge="end"
                            aria-label={\`\${t.deleteView}: \${viewName(v, t)}\`}
                            onClick={(e) => {
                                e.stopPropagation();
                                remove(v.id);
                            }}
                        >
                            <DeleteOutlined fontSize="small" />
                        </IconButton>
                    </MenuItem>
                ))}
                <Divider />
                <MenuItem
                    onClick={() => {
                        setAnchor(null);
                        setNaming(true);
                    }}
                >
                    <ListItemIcon>
                        <BookmarkAddOutlined fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>{t.saveView}</ListItemText>
                </MenuItem>
            </Menu>
            <Dialog open={naming} onClose={() => setNaming(false)} fullWidth maxWidth="xs">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        save();
                    }}
                >
                    <DialogTitle>{t.saveViewAs}</DialogTitle>
                    <DialogContent>
                        <TextField
                            // oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog opens to type this field
                            autoFocus
                            fullWidth
                            margin="dense"
                            label={t.viewName}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setNaming(false)}>{t.cancel}</Button>
                        <Button type="submit" variant="contained" disabled={!name.trim()}>
                            {t.saveView}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>
        </>
    );
}
`;export{e as default};