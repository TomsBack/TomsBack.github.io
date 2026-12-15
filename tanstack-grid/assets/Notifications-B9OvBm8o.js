var e=`import CloseIcon from "@mui/icons-material/Close";
import NotificationsIcon from "@mui/icons-material/NotificationsOutlined";
import {
    Alert,
    Badge,
    Box,
    Button,
    Divider,
    Drawer,
    IconButton,
    List,
    ListItem,
    Snackbar,
    Stack,
    Tooltip,
    Typography,
} from "@mui/material";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";
import type { AtlasLink, AtlasNotice } from "../contract";
import type { AtlasShellText } from "./text";

export interface NoticeEntry {
    readonly id: number;
    readonly notice: AtlasNotice;
    readonly at: number;
}

const HISTORY = 100;

/** Notices: the newest shows as a toast, every one stays in the history until cleared. */
export function useNotices() {
    const [entries, setEntries] = useState<NoticeEntry[]>([]);
    const [toast, setToast] = useState<NoticeEntry | null>(null);
    const [readUpTo, setReadUpTo] = useState(0);
    const lastId = useRef(0);
    const push = useCallback((notice: AtlasNotice) => {
        const entry = { id: ++lastId.current, notice, at: Date.now() };
        setToast(entry);
        setEntries((list) => [entry, ...list].slice(0, HISTORY));
    }, []);
    const unread = entries.filter((e) => e.id > readUpTo).length;
    return {
        entries,
        toast,
        unread,
        push,
        closeToast: () => setToast(null),
        markRead: () => setReadUpTo(entries[0]?.id ?? 0),
        clear: () => {
            setEntries([]);
            setToast(null);
        },
        remove: (id: number) => setEntries((list) => list.filter((e) => e.id !== id)),
    };
}

export type Notices = ReturnType<typeof useNotices>;

const SEVERITY = { info: "info", success: "success", warning: "warning", error: "error" } as const;

interface NoticeButtonsProps {
    notice: AtlasNotice;
    text: AtlasShellText;
    onOpen: (link: AtlasLink) => void;
    onDone?: () => void;
}

function NoticeButtons({ notice, text, onOpen, onDone }: NoticeButtonsProps): JSX.Element {
    return (
        <>
            {notice.action && (
                <Button
                    color="inherit"
                    size="small"
                    onClick={() => {
                        notice.action!.run();
                        onDone?.();
                    }}
                >
                    {notice.action.label}
                </Button>
            )}
            {notice.link && (
                <Button
                    color="inherit"
                    size="small"
                    onClick={() => {
                        onOpen(notice.link!);
                        onDone?.();
                    }}
                >
                    {text.open}
                </Button>
            )}
        </>
    );
}

export function NoticeToast({
    notices,
    text,
    onOpen,
}: {
    notices: Notices;
    text: AtlasShellText;
    onOpen: (link: AtlasLink) => void;
}): JSX.Element {
    const entry = notices.toast;
    return (
        <Snackbar
            key={entry?.id}
            open={entry !== null}
            autoHideDuration={entry?.notice.action ? 8000 : 5000}
            onClose={(_, reason) => reason !== "clickaway" && notices.closeToast()}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            sx={{ position: "absolute" }}
        >
            <Alert
                severity={SEVERITY[entry?.notice.tone ?? "info"]}
                variant="filled"
                onClose={notices.closeToast}
                action={
                    entry ? (
                        <Stack direction="row" sx={{ alignItems: "center" }}>
                            <NoticeButtons
                                notice={entry.notice}
                                text={text}
                                onOpen={onOpen}
                                onDone={notices.closeToast}
                            />
                            <IconButton
                                size="small"
                                color="inherit"
                                aria-label={text.dismiss}
                                onClick={notices.closeToast}
                            >
                                <CloseIcon fontSize="small" />
                            </IconButton>
                        </Stack>
                    ) : undefined
                }
                sx={{ minWidth: 280, maxWidth: 520, alignItems: "center" }}
            >
                {entry?.notice.text}
            </Alert>
        </Snackbar>
    );
}

const ago = (at: number, now: number, text: AtlasShellText, tag: string) => {
    const minutes = Math.floor((now - at) / 60_000);
    if (minutes < 1) return text.justNow;
    if (minutes < 60) return text.minutesAgo(minutes);
    return new Date(at).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit" });
};

export function NotificationsButton({
    notices,
    text,
    onOpen,
    tag,
}: {
    notices: Notices;
    text: AtlasShellText;
    onOpen: (link: AtlasLink) => void;
    tag: string;
}): JSX.Element {
    const [open, setOpen] = useState(false);
    const [now, setNow] = useState(Date.now);
    // The "min ago" labels move on while the drawer is open.
    useEffect(() => {
        if (!open) return;
        const timer = setInterval(() => setNow(Date.now()), 30_000);
        return () => clearInterval(timer);
    }, [open]);
    const label =
        notices.unread > 0
            ? \`\${text.notifications}, \${text.eventCount(notices.unread)}\`
            : text.notifications;
    return (
        <>
            <Tooltip title={text.notifications}>
                <IconButton
                    color="inherit"
                    aria-label={label}
                    data-tour="notifications"
                    onClick={() => {
                        setNow(Date.now());
                        setOpen(true);
                        notices.markRead();
                    }}
                >
                    <Badge badgeContent={notices.unread} color="error" max={99}>
                        <NotificationsIcon />
                    </Badge>
                </IconButton>
            </Tooltip>
            <Drawer
                anchor="right"
                open={open}
                onClose={() => setOpen(false)}
                slotProps={{ paper: { sx: { width: { xs: "100%", sm: 400 } } } }}
            >
                <Stack
                    direction="row"
                    sx={{ alignItems: "center", px: 2, py: 1.5, gap: 1 }}
                    component="header"
                >
                    <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
                        {text.notifications}
                    </Typography>
                    <Button size="small" onClick={notices.clear} disabled={!notices.entries.length}>
                        {text.clearAll}
                    </Button>
                    <IconButton aria-label={text.close} onClick={() => setOpen(false)}>
                        <CloseIcon />
                    </IconButton>
                </Stack>
                <Divider />
                {notices.entries.length === 0 ? (
                    <Typography sx={{ p: 3 }} color="text.secondary">
                        {text.noNotifications}
                    </Typography>
                ) : (
                    <List aria-label={text.notifications} sx={{ overflow: "auto" }}>
                        {notices.entries.map((entry) => (
                            <ListItem
                                key={entry.id}
                                divider
                                sx={{ display: "block", py: 1 }}
                                secondaryAction={
                                    <IconButton
                                        edge="end"
                                        size="small"
                                        aria-label={text.dismiss}
                                        onClick={() => notices.remove(entry.id)}
                                    >
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                }
                            >
                                <Alert
                                    severity={SEVERITY[entry.notice.tone ?? "info"]}
                                    variant="outlined"
                                    sx={{ border: 0, p: 0, pr: 4, bgcolor: "transparent" }}
                                >
                                    <Typography variant="body2">{entry.notice.text}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {ago(entry.at, now, text, tag)}
                                    </Typography>
                                    <Box sx={{ mt: 0.5, ml: -1 }}>
                                        <NoticeButtons
                                            notice={entry.notice}
                                            text={text}
                                            onOpen={(link) => {
                                                setOpen(false);
                                                onOpen(link);
                                            }}
                                        />
                                    </Box>
                                </Alert>
                            </ListItem>
                        ))}
                    </List>
                )}
            </Drawer>
        </>
    );
}
`;export{e as default};