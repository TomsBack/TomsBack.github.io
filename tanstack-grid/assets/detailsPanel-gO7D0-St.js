var e=`import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import {
    Box,
    Chip,
    Divider,
    IconButton,
    Paper,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import { useState, type JSX } from "react";

import { FileIcon } from "./fileIcons";
import {
    exactBytes,
    formatBytes,
    isFolder,
    LONG_DATE,
    TAGS,
    tagList,
    typeLabel,
    type FileItem,
} from "./files";
import { FilePreview } from "./preview";

function Row({ label, value, title }: { label: string; value: string; title?: string }) {
    return (
        <Stack direction="row" useFlexGap sx={{ gap: 1, justifyContent: "space-between" }}>
            <Typography variant="body2" color="text.secondary">
                {label}
            </Typography>
            <Typography
                variant="body2"
                title={title}
                sx={{ textAlign: "right", overflowWrap: "anywhere" }}
            >
                {value}
            </Typography>
        </Stack>
    );
}

/** Saves one property of one item through the list grid's editing. */
export type SaveProperty = (
    item: FileItem,
    field: "tags" | "starred" | "comment",
    value: unknown,
) => void;

function Comment({ item, save }: { item: FileItem; save: SaveProperty }): JSX.Element {
    const [draft, setDraft] = useState(item.comment);
    const [shown, setShown] = useState(item);
    // A new item or a saved change from elsewhere resets the draft.
    if (shown !== item) {
        setShown(item);
        setDraft(item.comment);
    }
    return (
        <TextField
            label="Comment"
            size="small"
            multiline
            maxRows={4}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => draft !== item.comment && save(item, "comment", draft)}
            onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (draft !== item.comment) save(item, "comment", draft);
                }
            }}
        />
    );
}

function Properties({ item, save }: { item: FileItem; save: SaveProperty }): JSX.Element {
    const tags = tagList(item.tags);
    const toggleTag = (name: string) => {
        const next = tags.includes(name) ? tags.filter((t) => t !== name) : [...tags, name];
        save(item, "tags", next.join(", "));
    };
    return (
        <>
            <Stack direction="row" useFlexGap sx={{ gap: 0.5, flexWrap: "wrap" }} aria-label="Tags">
                {TAGS.map(({ name, color }) => {
                    const on = tags.includes(name);
                    return (
                        <Chip
                            key={name}
                            label={name}
                            size="small"
                            clickable
                            aria-pressed={on}
                            onClick={() => toggleTag(name)}
                            variant={on ? "filled" : "outlined"}
                            sx={
                                on
                                    ? {
                                          bgcolor: color,
                                          color: "#fff",
                                          "&:hover": { bgcolor: color },
                                      }
                                    : { borderColor: color, color }
                            }
                        />
                    );
                })}
            </Stack>
            <Comment item={item} save={save} />
        </>
    );
}

/** The selection's preview and facts; several selected show their count and total size. */
export function DetailsPanel({
    items,
    folder,
    location,
    save,
}: {
    /** The selection; empty shows the open folder. */
    items: readonly FileItem[];
    folder: FileItem | undefined;
    location: string;
    save: SaveProperty;
}): JSX.Element {
    const single = items.length === 1 ? items[0] : items.length === 0 ? folder : undefined;
    const editable = items.length === 1;
    const total = items.reduce((sum, i) => sum + (i.size || 0), 0);
    return (
        <Paper
            component="aside"
            variant="outlined"
            aria-label="Details"
            sx={{
                p: 2,
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                minWidth: 0,
                height: "100%",
                overflow: "auto",
            }}
        >
            {single ? (
                <>
                    <Box sx={{ borderRadius: 1, overflow: "hidden" }}>
                        <FilePreview item={single} />
                    </Box>
                    <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: "center" }}>
                        <FileIcon kind={single.kind} />
                        <Typography
                            variant="subtitle2"
                            component="h2"
                            sx={{ overflowWrap: "anywhere", flex: 1 }}
                        >
                            {single.name}
                        </Typography>
                        {editable && (
                            <Tooltip title={single.starred ? "Unstar" : "Star"}>
                                <IconButton
                                    size="small"
                                    aria-label={single.starred ? "Unstar" : "Star"}
                                    aria-pressed={single.starred}
                                    onClick={() => save(single, "starred", !single.starred)}
                                >
                                    {single.starred ? (
                                        <StarIcon fontSize="small" color="warning" />
                                    ) : (
                                        <StarBorderIcon fontSize="small" />
                                    )}
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                    <Divider />
                    <Row label="Type" value={typeLabel(single)} />
                    <Row
                        label="Size"
                        value={formatBytes(single.size) || "Calculating"}
                        title={exactBytes(single.size)}
                    />
                    {isFolder(single) && (
                        <Row
                            label="Items"
                            value={(single.children?.length ?? 0).toLocaleString()}
                        />
                    )}
                    <Row label="Modified" value={LONG_DATE.format(single.modified)} />
                    <Row label="Created" value={LONG_DATE.format(single.created)} />
                    <Row label="Owner" value={single.owner} />
                    <Row label="Location" value={location} />
                    {editable && <Properties item={single} save={save} />}
                </>
            ) : (
                <>
                    <Typography variant="subtitle2" component="h2">
                        {items.length.toLocaleString()} items
                    </Typography>
                    <Divider />
                    <Row label="Size" value={formatBytes(total)} title={exactBytes(total)} />
                    <Row label="Folders" value={items.filter(isFolder).length.toLocaleString()} />
                    <Row label="Location" value={location} />
                </>
            )}
        </Paper>
    );
}
`;export{e as default};