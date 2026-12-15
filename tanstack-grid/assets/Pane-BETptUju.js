var e=`import CloseIcon from "@mui/icons-material/Close";
import SplitIcon from "@mui/icons-material/VerticalSplitOutlined";
import UnsplitIcon from "@mui/icons-material/CropSquare";
import {
    Alert,
    Box,
    Button,
    IconButton,
    LinearProgress,
    Menu,
    MenuItem,
    Stack,
    Tab,
    Tabs,
    Tooltip,
    Typography,
} from "@mui/material";
import {
    Activity,
    Component,
    Suspense,
    useCallback,
    useState,
    type ErrorInfo,
    type JSX,
    type ReactNode,
} from "react";
import type { AtlasModule, AtlasWorkspace } from "../contract";
import type { AtlasLanguage } from "./language";
import { type AtlasLayout, type AtlasView, type ModuleState, tabNumber } from "./model";
import { linkSubject } from "./recent";
import { forgetModule, moduleComponent } from "./registry";
import { moduleTitle, type AtlasShellText } from "./text";

class ModuleBoundary extends Component<
    { fallback: (retry: () => void) => ReactNode; children: ReactNode; onRetry: () => void },
    { failed: boolean }
> {
    override state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    override componentDidCatch(error: Error, info: ErrorInfo) {
        console.error(error, info.componentStack);
    }
    override render() {
        if (!this.state.failed) return this.props.children;
        return this.props.fallback(() => {
            this.props.onRetry();
            this.setState({ failed: false });
        });
    }
}

interface HostProps {
    view: AtlasView;
    workspace: AtlasWorkspace;
    text: AtlasShellText;
    onStateChange: (viewId: string, state: ModuleState) => void;
}

/** One view's module: its code loads on first use, its state is read once on mount. */
function ModuleHost({ view, workspace, text, onStateChange }: HostProps): JSX.Element {
    const [attempt, setAttempt] = useState(0);
    const [initialState] = useState(view.state);
    const View = moduleComponent(view.module);
    const onChange = useCallback(
        (next: Readonly<Record<string, unknown>>) => onStateChange(view.id, next),
        [onStateChange, view.id],
    );
    return (
        <ModuleBoundary
            key={attempt}
            onRetry={() => {
                forgetModule(view.module);
                setAttempt((n) => n + 1);
            }}
            fallback={(retry) => (
                <Alert
                    severity="error"
                    sx={{ m: 2 }}
                    action={
                        <Button color="inherit" size="small" onClick={retry}>
                            {text.retry}
                        </Button>
                    }
                >
                    {text.moduleFailed}
                </Alert>
            )}
        >
            <Suspense fallback={<LinearProgress aria-label={text.loadingModule} />}>
                {/* oxlint-disable-next-line react/static-components -- one cached lazy component per module */}
                <View
                    workspace={workspace}
                    params={view.params}
                    state={initialState}
                    onStateChange={onChange}
                />
            </Suspense>
        </ModuleBoundary>
    );
}

interface PaneProps {
    index: number;
    layout: AtlasLayout;
    modules: ReadonlyMap<string, AtlasModule>;
    language: AtlasLanguage;
    text: AtlasShellText;
    workspace: AtlasWorkspace;
    focused: boolean;
    split: boolean;
    canSplit: boolean;
    /** Share of the width, as a flex grow. */
    grow: number;
    onActivate: (viewId: string) => void;
    onClose: (viewId: string) => void;
    onCloseOthers: (viewId: string) => void;
    onDuplicate: (viewId: string) => void;
    onMove: (viewId: string) => void;
    onToggleSplit: () => void;
    onFocus: () => void;
    onStateChange: (viewId: string, state: ModuleState) => void;
}

/** A tab strip and its views; hidden views keep their state but run no effects (\`Activity\`). */
export function Pane(props: PaneProps): JSX.Element {
    const { index, layout, modules, language, text, workspace, focused, split } = props;
    const pane = layout.panes[index];
    const [menu, setMenu] = useState<{ el: HTMLElement; viewId: string } | null>(null);

    const label = (view: AtlasView) => {
        const module = modules.get(view.module);
        const title = module ? moduleTitle(module, language) : view.module;
        const n = tabNumber(layout, view.id);
        const subject = view.params
            ? linkSubject({ module: view.module, params: view.params })
            : null;
        return { title: n > 1 ? \`\${title} \${n}\` : title, subject, module };
    };

    return (
        <Box
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a labelled pane landmark
            role="region"
            aria-label={split ? text.pane(index + 1) : text.workspaceLabel}
            onFocusCapture={props.onFocus}
            onPointerDownCapture={props.onFocus}
            sx={{
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
                minHeight: 0,
                flex: \`\${props.grow} 1 0%\`,
                outline: split && focused ? 2 : 0,
                outlineColor: "primary.main",
                outlineOffset: -2,
            }}
        >
            <Stack
                direction="row"
                sx={{
                    alignItems: "center",
                    borderBottom: 1,
                    borderColor: "divider",
                    minHeight: 40,
                }}
            >
                <Tabs
                    value={pane.active ?? false}
                    onChange={(_, viewId: string) => props.onActivate(viewId)}
                    variant="scrollable"
                    scrollButtons="auto"
                    aria-label={text.tabsOf(split ? text.pane(index + 1) : text.workspaceLabel)}
                    data-tour={index === 0 ? "tabs" : undefined}
                    sx={{
                        flex: 1,
                        minHeight: 40,
                        "& .MuiTab-root": { minHeight: 40, py: 0, pr: 1, textTransform: "none" },
                    }}
                >
                    {pane.tabs.map((viewId) => {
                        const view = layout.views[viewId];
                        const { title, subject, module } = label(view);
                        const Icon = module?.icon;
                        return (
                            <Tab
                                key={viewId}
                                value={viewId}
                                id={\`atlas-tab-\${viewId}\`}
                                aria-controls={\`atlas-view-\${viewId}\`}
                                onAuxClick={(e) => {
                                    if (e.button === 1) props.onClose(viewId);
                                }}
                                onMouseDown={(e) => {
                                    // A middle click would start the browser's autoscroll.
                                    if (e.button === 1) e.preventDefault();
                                }}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    setMenu({ el: e.currentTarget, viewId });
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Delete") props.onClose(viewId);
                                    else if (
                                        e.key === "ContextMenu" ||
                                        (e.shiftKey && e.key === "F10")
                                    ) {
                                        e.preventDefault();
                                        setMenu({ el: e.currentTarget, viewId });
                                    }
                                }}
                                icon={Icon ? <Icon fontSize="small" /> : undefined}
                                iconPosition="start"
                                label={
                                    <Stack direction="row" sx={{ alignItems: "center", gap: 0.5 }}>
                                        <span>{title}</span>
                                        {subject && (
                                            <Typography
                                                component="span"
                                                variant="caption"
                                                color="text.secondary"
                                            >
                                                {subject}
                                            </Typography>
                                        )}
                                        <Box
                                            component="span"
                                            aria-hidden
                                            title={text.closeTab}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                props.onClose(viewId);
                                            }}
                                            sx={{
                                                display: "inline-flex",
                                                borderRadius: "50%",
                                                p: 0.25,
                                                ml: 0.5,
                                                "&:hover": { bgcolor: "action.hover" },
                                            }}
                                        >
                                            <CloseIcon sx={{ fontSize: 16 }} />
                                        </Box>
                                    </Stack>
                                }
                                sx={{ gap: 0.5 }}
                            />
                        );
                    })}
                </Tabs>
                {props.canSplit && (
                    <Tooltip title={split ? text.closeSplit : text.split}>
                        <span>
                            <IconButton
                                size="small"
                                aria-label={split ? text.closeSplit : text.split}
                                aria-keyshortcuts="Alt+\\"
                                onClick={props.onToggleSplit}
                                disabled={!split && pane.tabs.length === 0}
                                sx={{ mx: 0.5 }}
                            >
                                {split ? (
                                    <UnsplitIcon fontSize="small" />
                                ) : (
                                    <SplitIcon fontSize="small" />
                                )}
                            </IconButton>
                        </span>
                    </Tooltip>
                )}
            </Stack>
            <Box sx={{ position: "relative", flex: 1, minHeight: 0 }}>
                {pane.tabs.length === 0 && (
                    <Typography color="text.secondary" sx={{ p: 4, textAlign: "center" }}>
                        {text.noTabs}
                    </Typography>
                )}
                {pane.tabs.map((viewId) => {
                    const view = layout.views[viewId];
                    const visible = viewId === pane.active;
                    return (
                        <Activity key={viewId} mode={visible ? "visible" : "hidden"}>
                            <Box
                                role="tabpanel"
                                id={\`atlas-view-\${viewId}\`}
                                aria-labelledby={\`atlas-tab-\${viewId}\`}
                                sx={{
                                    position: "absolute",
                                    inset: 0,
                                    overflow: "auto",
                                    display: "flex",
                                    flexDirection: "column",
                                }}
                            >
                                <ModuleHost
                                    view={view}
                                    workspace={workspace}
                                    text={text}
                                    onStateChange={props.onStateChange}
                                />
                            </Box>
                        </Activity>
                    );
                })}
            </Box>
            <Menu
                anchorEl={menu?.el}
                open={menu !== null}
                onClose={() => setMenu(null)}
                slotProps={{ list: { "aria-label": text.tabMenu, dense: true } }}
            >
                {(
                    [
                        [text.duplicate, props.onDuplicate],
                        ...(props.canSplit ? ([[text.moveToOther, props.onMove]] as const) : []),
                        [text.closeOthers, props.onCloseOthers],
                        [text.closeTab, props.onClose],
                    ] as const
                ).map(([itemLabel, run]) => (
                    <MenuItem
                        key={itemLabel}
                        onClick={() => {
                            if (menu) run(menu.viewId);
                            setMenu(null);
                        }}
                    >
                        {itemLabel}
                    </MenuItem>
                ))}
            </Menu>
        </Box>
    );
}

interface DividerProps {
    ratio: number;
    onRatio: (ratio: number) => void;
    text: AtlasShellText;
}

/** The split's handle: drag it, or focus it and press the arrow keys. */
export function PaneDivider({ ratio, onRatio, text }: DividerProps): JSX.Element {
    return (
        <Box
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a focusable splitter with a value; an hr is neither
            role="separator"
            aria-orientation="vertical"
            aria-label={text.split}
            aria-valuemin={20}
            aria-valuemax={80}
            aria-valuenow={Math.round(ratio * 100)}
            tabIndex={0}
            onKeyDown={(e) => {
                const step = e.key === "ArrowLeft" ? -0.05 : e.key === "ArrowRight" ? 0.05 : 0;
                if (!step) return;
                e.preventDefault();
                onRatio(ratio + step);
            }}
            onPointerDown={(e) => {
                const box = e.currentTarget.parentElement?.getBoundingClientRect();
                if (!box) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const move = (ev: PointerEvent) => onRatio((ev.clientX - box.left) / box.width);
                const target = e.currentTarget;
                const up = () => {
                    target.removeEventListener("pointermove", move);
                    target.removeEventListener("pointerup", up);
                };
                target.addEventListener("pointermove", move);
                target.addEventListener("pointerup", up);
            }}
            sx={{
                width: 6,
                flexShrink: 0,
                cursor: "col-resize",
                bgcolor: "divider",
                touchAction: "none",
                "&:hover, &:focus-visible": { bgcolor: "primary.main", outline: "none" },
            }}
        />
    );
}
`;export{e as default};