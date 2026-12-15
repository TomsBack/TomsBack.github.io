var e=`import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import PlaylistAddOutlined from "@mui/icons-material/PlaylistAddOutlined";
import PrintOutlined from "@mui/icons-material/PrintOutlined";
import {
    Avatar,
    Box,
    Button,
    Chip,
    Divider,
    Paper,
    Stack,
    Step,
    StepLabel,
    Stepper,
    Typography,
} from "@mui/material";
import { useMemo, useState, useSyncExternalStore, type JSX } from "react";

import type { GridState } from "../../../../../index";
import { customer } from "../../data/entities";
import { STATUS_COLORS } from "./columns";
import {
    daysLate,
    linesTotal,
    NEXT_STATUSES,
    orderNumber,
    PROMISED_DAYS,
    type Order,
    type OrderLine,
} from "./data/orderModel";
import { getLinesVersion, linesOf, saveLines, subscribeLines } from "./data/ordersStore";
import LinesGrid, { BLANK, blankLine } from "./LinesGrid";
import { useOrders } from "./ordersContext";

const FLOW = ["Draft", "Confirmed", "Picking", "Shipped", "Delivered"] as const;
const ROW_HEIGHT = 36;

function Row({ label, value }: { label: string; value: string }): JSX.Element {
    return (
        <Stack direction="row" useFlexGap sx={{ gap: 2, justifyContent: "space-between" }}>
            <Typography variant="body2" color="text.secondary">
                {label}
            </Typography>
            <Typography variant="body2" sx={{ textAlign: "right" }}>
                {value}
            </Typography>
        </Stack>
    );
}

/** One order: its customer, where it is in the flow, and its lines in an editable grid. */
export default function OrderDetail({ order }: { order: Order }): JSX.Element {
    const { words, workspace, setStatus, openPrint, openEntry, focusCustomer, refresh } =
        useOrders();
    const { t } = words;
    const version = useSyncExternalStore(subscribeLines, getLinesVersion);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- a save elsewhere bumps the version: read the lines again
    const saved = useMemo(() => linesOf(order), [order, version]);
    const [draft, setDraft] = useState<readonly OrderLine[] | null>(null);
    const [picked, setPicked] = useState<GridState["rowSelection"]>({});
    const [saving, setSaving] = useState(false);
    const lines = draft ?? saved;
    const c = useMemo(() => customer(order.customerId), [order.customerId]);
    const late = daysLate(order);
    const step = FLOW.indexOf(order.status as (typeof FLOW)[number]);
    const next = NEXT_STATUSES[order.status] ?? [];
    const real = lines.filter((l) => l.productId !== BLANK);
    const pickedIds = Object.keys(picked).filter((id) => picked[id]);

    const save = async () => {
        setSaving(true);
        try {
            await saveLines(order, real);
            setDraft(null);
            refresh();
            workspace.notify({
                text: words.f("linesSaved", { number: orderNumber(order.id) }),
                tone: "success",
            });
        } catch (err) {
            workspace.notify({ text: (err as Error).message, tone: "error" });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Stack
            direction={{ xs: "column", md: "row" }}
            useFlexGap
            sx={{ gap: 2, p: 1.5, alignItems: "stretch", maxWidth: 1400 }}
        >
            <Paper variant="outlined" sx={{ p: 1.5, width: { md: 300 }, flex: "none" }}>
                <Stack direction="row" useFlexGap sx={{ gap: 1.5, alignItems: "center", mb: 1 }}>
                    <Avatar sx={{ bgcolor: "primary.main" }}>
                        {c.name
                            .split(" ")
                            .map((p) => p[0])
                            .join("")}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle1" component="h3">
                            {c.name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {c.company ?? words.v(c.segment)}
                        </Typography>
                    </Box>
                </Stack>
                <Stack useFlexGap sx={{ gap: 0.5 }}>
                    <Row label={t.colCustomerId} value={c.code} />
                    <Row label={t.colSegment} value={words.v(c.segment)} />
                    <Row label={t.colCountry} value={words.v(c.country)} />
                    <Row label={t.since} value={words.date.format(c.since)} />
                    {c.creditLimit > 0 && (
                        <Row label={t.creditLimit} value={words.money.format(c.creditLimit)} />
                    )}
                </Stack>
                <Stack direction="row" useFlexGap sx={{ gap: 1, mt: 1.5, flexWrap: "wrap" }}>
                    <Button
                        size="small"
                        startIcon={<OpenInNewOutlined />}
                        onClick={() =>
                            workspace.open({ module: "customers", params: { customerId: c.id } })
                        }
                    >
                        {t.openCustomer}
                    </Button>
                    <Button size="small" onClick={() => focusCustomer(c.id)}>
                        {t.customerOrders}
                    </Button>
                </Stack>
            </Paper>

            <Paper variant="outlined" sx={{ p: 1.5, width: { md: 320 }, flex: "none" }}>
                <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
                    {t.timeline}
                </Typography>
                {step >= 0 ? (
                    <Stepper activeStep={step} orientation="vertical" sx={{ mb: 1 }}>
                        {FLOW.map((s) => (
                            <Step key={s} completed={FLOW.indexOf(s) < step}>
                                <StepLabel>{words.v(s)}</StepLabel>
                            </Step>
                        ))}
                    </Stepper>
                ) : (
                    <Chip
                        sx={{ mb: 1 }}
                        color={
                            STATUS_COLORS[order.status] === "default"
                                ? "default"
                                : STATUS_COLORS[order.status]
                        }
                        label={words.v(order.status)}
                    />
                )}
                <Stack useFlexGap sx={{ gap: 0.5 }}>
                    <Row label={t.colDate} value={words.date.format(order.orderDate)} />
                    <Row
                        label={t.promised}
                        value={\`\${PROMISED_DAYS[order.priority]} d, \${words.v(order.priority)}\`}
                    />
                    {order.shipDate && (
                        <Row label={t.shippedOn} value={words.date.format(order.shipDate)} />
                    )}
                    <Row
                        label={t.colLate}
                        value={late > 0 ? words.f("daysLate", { n: late }) : t.onTime}
                    />
                </Stack>
                {next.length > 0 && (
                    <>
                        <Divider sx={{ my: 1 }} />
                        <Typography variant="caption" color="text.secondary">
                            {t.moveTo}
                        </Typography>
                        <Stack
                            direction="row"
                            useFlexGap
                            sx={{ gap: 1, flexWrap: "wrap", mt: 0.5 }}
                        >
                            {next.map((s) => (
                                <Button
                                    key={s}
                                    size="small"
                                    variant="outlined"
                                    onClick={() => setStatus([order], s)}
                                >
                                    {words.v(s)}
                                </Button>
                            ))}
                        </Stack>
                    </>
                )}
            </Paper>

            <Paper variant="outlined" sx={{ p: 1.5, flex: 1, minWidth: 0 }}>
                <Stack
                    direction="row"
                    useFlexGap
                    sx={{ gap: 1, alignItems: "center", flexWrap: "wrap", mb: 1 }}
                >
                    <Typography variant="subtitle2" component="h3">
                        {\`\${t.lines}, \${orderNumber(order.id)}\`}
                    </Typography>
                    <Box sx={{ flex: 1 }} />
                    <Button
                        size="small"
                        startIcon={<PlaylistAddOutlined />}
                        onClick={() =>
                            setDraft([
                                ...lines,
                                blankLine(\`\${order.id}-n\${Date.now().toString(36)}\`),
                            ])
                        }
                    >
                        {t.addLine}
                    </Button>
                    <Button
                        size="small"
                        startIcon={<DeleteOutlined />}
                        disabled={pickedIds.length === 0 || lines.length - pickedIds.length < 1}
                        onClick={() => {
                            setDraft(lines.filter((l) => !picked[l.lineId]));
                            setPicked({});
                        }}
                    >
                        {t.removeLine}
                    </Button>
                    <Button
                        size="small"
                        startIcon={<PrintOutlined />}
                        onClick={() => openPrint(order)}
                    >
                        {t.print}
                    </Button>
                    <Button
                        size="small"
                        startIcon={<ContentCopyOutlined />}
                        onClick={() => openEntry({ customerId: order.customerId, lines: real })}
                    >
                        {t.duplicate}
                    </Button>
                </Stack>
                <LinesGrid
                    lines={lines}
                    onChange={setDraft}
                    words={words}
                    rowSelection={picked}
                    onRowSelectionChange={setPicked}
                    height={Math.min(lines.length, 6) * ROW_HEIGHT + 112}
                />
                <Stack
                    direction="row"
                    useFlexGap
                    sx={{ gap: 1, alignItems: "center", justifyContent: "flex-end", mt: 1 }}
                >
                    <Typography variant="body2" sx={{ mr: "auto" }}>
                        {\`\${t.orderTotal}: \${words.money.format(linesTotal(real))}\`}
                    </Typography>
                    {draft && (
                        <>
                            <Button size="small" onClick={() => setDraft(null)} disabled={saving}>
                                {t.discard}
                            </Button>
                            <Button
                                size="small"
                                variant="contained"
                                onClick={() => void save()}
                                disabled={saving || real.length === 0}
                            >
                                {t.saveLines}
                            </Button>
                        </>
                    )}
                </Stack>
            </Paper>
        </Stack>
    );
}
`;export{e as default};