var e=`import AddIcon from "@mui/icons-material/Add";
import BookmarkAddIcon from "@mui/icons-material/BookmarkAdd";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import SearchIcon from "@mui/icons-material/Search";
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    InputAdornment,
    MenuItem,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import { createContext, use, useState, type JSX } from "react";

import { DensityButton, type GridToolbarProps } from "../../../index";
import type { Task } from "./tasks";
import type { SavedView } from "./views";

export interface TrackerToolbarProps {
    shown: number;
    selected: number;
    search: string;
    onSearch: (text: string) => void;
    views: readonly SavedView[];
    view: string;
    onPickView: (name: string) => void;
    onSaveView: (name: string) => void;
    onNewTask: () => void;
    onMarkDone: () => void;
    onExport: () => void;
}

const count = new Intl.NumberFormat("en-US");

function SaveViewDialog({
    open,
    taken,
    onClose,
    onSave,
}: {
    open: boolean;
    taken: readonly string[];
    onClose: () => void;
    onSave: (name: string) => void;
}): JSX.Element {
    const [name, setName] = useState("");
    const trimmed = name.trim();
    const error = taken.includes(trimmed) ? "A view has this name" : "";
    const save = () => {
        if (!trimmed || error) return;
        onSave(trimmed);
        setName("");
    };
    return (
        <Dialog open={open} onClose={onClose}>
            <DialogTitle>Save view</DialogTitle>
            <DialogContent>
                <TextField
                    margin="dense"
                    label="View name"
                    value={name}
                    error={!!error}
                    helperText={error || "Saves filters, grouping, sorting and columns."}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && save()}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button variant="contained" disabled={!trimmed || !!error} onClick={save}>
                    Save
                </Button>
            </DialogActions>
        </Dialog>
    );
}

/** The tracker's own toolbar: task actions, search, views, export and density. */
export function TrackerToolbar(p: TrackerToolbarProps): JSX.Element {
    const [saving, setSaving] = useState(false);
    return (
        <Stack
            direction="row"
            useFlexGap
            sx={{ flexWrap: "wrap", alignItems: "center", gap: 1, p: 1 }}
        >
            <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={p.onNewTask}>
                New task
            </Button>
            <Button
                size="small"
                startIcon={<DoneAllIcon />}
                disabled={p.selected === 0}
                onClick={p.onMarkDone}
            >
                Mark done
            </Button>
            <TextField
                size="small"
                select
                label="View"
                value={p.view}
                onChange={(e) => p.onPickView(e.target.value)}
                sx={{ minWidth: 170 }}
            >
                {p.view === "" && (
                    <MenuItem value="" disabled>
                        Custom
                    </MenuItem>
                )}
                {p.views.map((v) => (
                    <MenuItem key={v.name} value={v.name}>
                        {v.name}
                    </MenuItem>
                ))}
            </TextField>
            <Button size="small" startIcon={<BookmarkAddIcon />} onClick={() => setSaving(true)}>
                Save view
            </Button>
            <TextField
                size="small"
                placeholder="Search tasks"
                value={p.search}
                onChange={(e) => p.onSearch(e.target.value)}
                slotProps={{
                    htmlInput: { "aria-label": "Search tasks" },
                    input: {
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon fontSize="small" />
                            </InputAdornment>
                        ),
                    },
                }}
                sx={{ width: 200 }}
            />
            <Typography
                variant="body2"
                color="text.secondary"
                component="output"
                aria-label="Tasks shown"
                sx={{ flexGrow: 1, minWidth: 96 }}
            >
                {count.format(p.shown)} tasks
                {p.selected > 0 ? \`, \${count.format(p.selected)} selected\` : ""}
            </Typography>
            <Button size="small" startIcon={<FileDownloadIcon />} onClick={p.onExport}>
                Export CSV
            </Button>
            <DensityButton />
            <SaveViewDialog
                open={saving}
                taken={p.views.map((v) => v.name)}
                onClose={() => setSaving(false)}
                onSave={(name) => {
                    setSaving(false);
                    p.onSaveView(name);
                }}
            />
        </Stack>
    );
}

/** What the tracker's toolbar needs beyond the grid's toolbar props. */
export type TrackerActions = Omit<TrackerToolbarProps, "shown" | "search" | "onSearch">;

// Its own context: callbacks in \`slotProps\` would change the grid's slots every render.
export const TrackerActionsContext = createContext<TrackerActions | null>(null);

/** The grid's \`toolbar\` slot: counts and the search come from the grid. */
export function TrackerToolbarSlot(p: GridToolbarProps<Task>): JSX.Element {
    const actions = use(TrackerActionsContext)!;
    return (
        <TrackerToolbar
            {...actions}
            shown={p.filteredRowCount ?? 0}
            search={p.quickFilterText ?? ""}
            onSearch={p.onQuickFilterChange ?? (() => {})}
        />
    );
}
`;export{e as default};