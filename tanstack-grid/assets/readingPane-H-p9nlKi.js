var e=`import ArchiveIcon from "@mui/icons-material/Archive";
import DeleteIcon from "@mui/icons-material/Delete";
import MarkEmailUnreadIcon from "@mui/icons-material/MarkEmailUnread";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import { Box, Chip, Divider, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import type { JSX } from "react";

import type { MailServer } from "./mailServer";

const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

export type PaneAction = "archive" | "delete" | "unread" | "star";

/** The open thread's messages, oldest first, with its actions. */
export function ReadingPane({
    server,
    thread,
    onAction,
}: {
    server: MailServer;
    thread: number | null;
    /** Read again whenever the server changes. */
    version: number;
    onAction: (action: PaneAction) => void;
}): JSX.Element {
    const open = thread === null ? null : server.thread(thread);
    if (!open)
        return (
            <Stack sx={{ height: "100%", alignItems: "center", justifyContent: "center" }}>
                <Typography color="text.secondary">No message open</Typography>
            </Stack>
        );
    const action = (label: string, key: string, icon: JSX.Element, a: PaneAction) => (
        <Tooltip title={\`\${label} (\${key})\`}>
            <IconButton size="small" aria-label={label} onClick={() => onAction(a)}>
                {icon}
            </IconButton>
        </Tooltip>
    );
    return (
        <Box
            component="section"
            aria-label="Reading pane"
            sx={{ height: "100%", overflow: "auto", p: 2, boxSizing: "border-box" }}
        >
            <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
                <Typography variant="h6" component="h2" sx={{ flex: 1, minWidth: 0 }} noWrap>
                    {open.subject}
                </Typography>
                {action("Archive", "E", <ArchiveIcon fontSize="small" />, "archive")}
                {action("Delete", "#", <DeleteIcon fontSize="small" />, "delete")}
                {action("Mark unread", "U", <MarkEmailUnreadIcon fontSize="small" />, "unread")}
                {action(
                    open.starred ? "Unstar" : "Star",
                    "S",
                    open.starred ? (
                        <StarIcon fontSize="small" />
                    ) : (
                        <StarBorderIcon fontSize="small" />
                    ),
                    "star",
                )}
            </Stack>
            <Stack direction="row" sx={{ gap: 0.5, mt: 0.5 }}>
                {open.labels.map((l) => (
                    <Chip key={l} size="small" label={l} />
                ))}
                <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                    {open.messages.length} {open.messages.length === 1 ? "message" : "messages"}
                </Typography>
            </Stack>
            {open.messages.map((m) => (
                <Box key={m.id} component="article" aria-label={\`Message from \${m.from}\`}>
                    <Divider sx={{ my: 1.5 }} />
                    <Stack direction="row" sx={{ gap: 1, alignItems: "baseline" }}>
                        <Typography variant="subtitle2">{m.from}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
                            {m.email}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            {when.format(m.at)}
                        </Typography>
                    </Stack>
                    {m.body.map((line, i) => (
                        <Typography key={i} variant="body2" sx={{ mt: 1 }}>
                            {line}
                        </Typography>
                    ))}
                </Box>
            ))}
        </Box>
    );
}
`;export{e as default};