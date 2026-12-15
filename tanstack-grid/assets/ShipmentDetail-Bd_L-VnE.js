var e=`import CloseIcon from "@mui/icons-material/Close";
import {
    Box,
    Button,
    Chip,
    Divider,
    IconButton,
    Stack,
    Step,
    StepLabel,
    Stepper,
    Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { SparkLineChart } from "@mui/x-charts/SparkLineChart";
import { useSyncExternalStore, type JSX } from "react";

import type { AtlasWorkspace } from "../../contract";
import type { ShipmentFeed } from "./feed";
import { STATUS_COLORS } from "./liveColumns";
import { COLD_LIMIT_C, DAY_MS, startOfToday, type Shipment } from "./shipments";
import { formatDelay, type OpsText } from "./text";

const chipColor = (status: Shipment["status"]) => {
    const c = STATUS_COLORS[status];
    return c === "default"
        ? "default"
        : (c as "info" | "primary" | "warning" | "error" | "success");
};

function Fact({ label, value }: { label: string; value: string }): JSX.Element {
    return (
        <Stack direction="row" sx={{ gap: 2, justifyContent: "space-between" }}>
            <Typography variant="body2" color="text.secondary">
                {label}
            </Typography>
            <Typography
                variant="body2"
                sx={{ fontVariantNumeric: "tabular-nums", textAlign: "end" }}
            >
                {value}
            </Typography>
        </Stack>
    );
}

/** One shipment's route, load and links in the side pane; it follows the feed while shown. */
export function ShipmentDetail({
    id,
    feed,
    t,
    tag,
    workspace,
    onClose,
}: {
    id: string;
    feed: ShipmentFeed;
    t: OpsText;
    tag: string;
    workspace: AtlasWorkspace;
    onClose: () => void;
}): JSX.Element | null {
    // The feed notifies 4 times a second; the pane reads its shipment then.
    useSyncExternalStore(feed.subscribe, feed.getStats);
    const theme = useTheme();
    const s = feed.find(id);
    if (!s) return null;
    const today = startOfToday();
    const date = new Intl.DateTimeFormat(tag, { dateStyle: "medium" });
    const dateTime = new Intl.DateTimeFormat(tag, { dateStyle: "medium", timeStyle: "short" });
    const n = new Intl.NumberFormat(tag);
    const done = s.status === "delivered";
    const open = (module: string, params: Record<string, number>) =>
        workspace.open({ module, params });
    return (
        <Box
            component="section"
            aria-label={\`\${t.col.id} \${s.id}\`}
            sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.5 }}
        >
            <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
                <Typography variant="h6" component="h3" sx={{ fontVariantNumeric: "tabular-nums" }}>
                    {s.id}
                </Typography>
                <Chip size="small" color={chipColor(s.status)} label={t.status[s.status]} />
                {s.delayMin > 0 && (
                    <Chip
                        size="small"
                        color="error"
                        variant="outlined"
                        label={formatDelay(s.delayMin)}
                    />
                )}
                <IconButton
                    size="small"
                    onClick={onClose}
                    aria-label={t.detail.close}
                    sx={{ ml: "auto" }}
                >
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Stack>
            <Typography variant="body2" color="text.secondary">
                {s.inbound ? t.flow.in : t.flow.out}: {s.partner}, {s.country}
            </Typography>
            <Stepper
                activeStep={done ? t.checkpoints.length : s.scan}
                orientation="vertical"
                sx={{ "& .MuiStepConnector-line": { minHeight: 8 } }}
            >
                {t.checkpoints.map((label) => (
                    <Step key={label}>
                        <StepLabel>{label}</StepLabel>
                    </Step>
                ))}
            </Stepper>
            <Divider />
            <Stack sx={{ gap: 0.5 }}>
                <Fact
                    label={t.detail.departs}
                    value={date.format(new Date(today + s.departDay * DAY_MS))}
                />
                <Fact
                    label={t.detail.planned}
                    value={date.format(new Date(today + s.plannedDay * DAY_MS))}
                />
                <Fact label={t.col.eta} value={dateTime.format(s.eta)} />
                <Fact label={t.col.warehouse} value={s.warehouse} />
                <Fact label={t.col.carrier} value={s.carrier} />
                <Fact label={t.col.mode} value={t.mode[s.mode]} />
                <Fact label={t.col.sku} value={s.sku} />
                <Fact label={t.col.units} value={n.format(s.units)} />
                <Fact label={t.col.weight} value={\`\${n.format(s.weightKg)} kg\`} />
            </Stack>
            {s.temps && s.tempC !== null && (
                <>
                    <Divider />
                    <Typography variant="subtitle2" component="h4">
                        {t.detail.cold}
                    </Typography>
                    <Fact label={t.col.temp} value={\`\${n.format(s.tempC)} °C\`} />
                    <Fact label={t.detail.limit} value={\`\${n.format(COLD_LIMIT_C)} °C\`} />
                    <SparkLineChart
                        data={[...s.temps]}
                        height={56}
                        curve="natural"
                        area
                        color={
                            s.tempC > COLD_LIMIT_C
                                ? theme.palette.error.main
                                : theme.palette.info.main
                        }
                    />
                </>
            )}
            <Divider />
            <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
                {s.inbound ? (
                    <Button
                        size="small"
                        variant="outlined"
                        onClick={() => open("purchasing", { productId: s.productId })}
                    >
                        {t.detail.reorder}
                    </Button>
                ) : (
                    <Button
                        size="small"
                        variant="outlined"
                        onClick={() => open("customers", { customerId: s.partnerId })}
                    >
                        {t.detail.customer}
                    </Button>
                )}
                <Button
                    size="small"
                    variant="outlined"
                    onClick={() => open("catalog", { productId: s.productId })}
                >
                    {t.detail.product}
                </Button>
            </Stack>
        </Box>
    );
}
`;export{e as default};