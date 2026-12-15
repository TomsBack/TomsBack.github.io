var e=`import EditOutlined from "@mui/icons-material/EditOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import UndoOutlined from "@mui/icons-material/UndoOutlined";
import { Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type JSX,
} from "react";

import {
    csCZ,
    currencyColumn,
    dateColumn,
    enUS,
    Grid,
    numberColumn,
    statusColumn,
    textColumn,
    useGridApiRef,
    type GridCellParams,
    type GridColumnDef,
    type GridRow,
    type GridState,
    type OnCellEditCommit,
} from "../../../../../index";
import type { AtlasWorkspace } from "../../contract";
import {
    APPROVAL_LIMIT,
    canApprove,
    canSend,
    canSubmit,
    lockOf,
    ROLES,
    totalOf,
    type LockKind,
    type OrderBook,
    type PoLine,
    type PoStatus,
    type Priority,
    type PurchaseOrder,
    type Role,
} from "./orders";
import type { PurchasingText } from "./text";

const STATUS_COLORS: Record<PoStatus, string> = {
    draft: "default",
    submitted: "info",
    approved: "success",
    rejected: "error",
    sent: "primary",
};
const PRIORITIES: readonly Priority[] = ["normal", "rush"];
const FEATURES = { quickFilter: true, sidePanel: true, pagination: false } as const;
const LINE_FEATURES = { toolbar: false, selectionColumn: false, pagination: false } as const;
const PINNING = { start: ["id"], end: ["total"] };
const LINE_ROW_PX = 32;
const LINE_HEAD_PX = 36;
const poRowId = (po: PurchaseOrder) => po.id;
const lineRowId = (line: PoLine) => line.id;
const CURRENCY = "EUR";

/** A request to show one order; \`nonce\` repeats a request for the same id. */
export interface OrderFocus {
    readonly id: string;
    readonly nonce: number;
}

export function lockText(t: PurchasingText, po: PurchaseOrder, kind: LockKind | null): string {
    switch (kind) {
        case null:
            return t.orders.editable;
        case "viewOnly":
            return t.orders.viewOnly;
        case "waiting":
            return t.orders.waiting;
        case "approved":
        case "sent":
            return t.orders.final;
        case "otherBuyer":
            return t.orders.otherBuyer(po.buyer);
    }
}

function orderColumns(t: PurchasingText, role: Role): GridColumnDef<PurchaseOrder>[] {
    const statusColors = Object.fromEntries(
        (Object.keys(STATUS_COLORS) as PoStatus[]).map((s) => [t.status[s], STATUS_COLORS[s]]),
    );
    const editable = (po: PurchaseOrder) => lockOf(po, role) === null;
    return [
        textColumn<PurchaseOrder>("id", { header: t.col.po, size: 128 }),
        statusColumn<PurchaseOrder>((po) => t.status[po.status], {
            id: "status",
            header: t.col.status,
            size: 150,
            colors: statusColors,
        }),
        textColumn<PurchaseOrder>((po) => lockText(t, po, lockOf(po, role)), {
            id: "access",
            header: t.col.access,
            size: 190,
            cell: ({ row }) => {
                const locked = lockOf(row.original, role) !== null;
                const Icon = locked ? LockOutlined : EditOutlined;
                return (
                    <Stack
                        direction="row"
                        component="span"
                        sx={{ gap: 0.75, alignItems: "center", minWidth: 0 }}
                    >
                        <Icon
                            fontSize="inherit"
                            color={locked ? "disabled" : "primary"}
                            aria-hidden
                        />
                        <span className="tg-cell-text">
                            {lockText(t, row.original, lockOf(row.original, role))}
                        </span>
                    </Stack>
                );
            },
        }),
        textColumn<PurchaseOrder>("supplier", { header: t.col.supplier, size: 170 }),
        textColumn<PurchaseOrder>("warehouse", { header: t.col.warehouse, size: 120 }),
        textColumn<PurchaseOrder>("buyer", { header: t.col.buyer, size: 140 }),
        dateColumn<PurchaseOrder>("created", { header: t.col.created, size: 120 }),
        dateColumn<PurchaseOrder>("needBy", {
            header: t.col.needBy,
            size: 130,
            meta: { editable },
        }),
        textColumn<PurchaseOrder>("priority", {
            header: t.col.priority,
            size: 110,
            cell: ({ row }) => t.priority[row.original.priority],
            meta: {
                editable,
                editorOptions: PRIORITIES,
                getOptionLabel: (value) => t.priority[value as Priority] ?? value,
            },
        }),
        numberColumn<PurchaseOrder>((po) => po.lines.length, {
            id: "lines",
            header: t.col.lines,
            size: 90,
        }),
        textColumn<PurchaseOrder>("note", { header: t.col.note, size: 200, meta: { editable } }),
        currencyColumn<PurchaseOrder>("total", {
            header: t.col.total,
            size: 130,
            currency: CURRENCY,
        }),
    ];
}

function lineColumns(t: PurchasingText, editable: boolean): GridColumnDef<PoLine>[] {
    return [
        textColumn<PoLine>("sku", { header: t.col.sku, size: 110 }),
        textColumn<PoLine>("name", { header: t.col.product, size: 220 }),
        numberColumn<PoLine>("qty", {
            header: t.col.qty,
            size: 110,
            meta: {
                editable,
                validate: (value) =>
                    typeof value === "number" && value > 0 ? null : t.orders.positive,
            },
        }),
        currencyColumn<PoLine>("unitCost", {
            header: t.col.unitCost,
            size: 120,
            currency: CURRENCY,
        }),
        currencyColumn<PoLine>((l) => l.qty * l.unitCost, {
            id: "lineTotal",
            header: t.col.lineTotal,
            size: 130,
            currency: CURRENCY,
        }),
    ];
}

/** One order's lines; quantities are editable while the order is. */
function OrderLines({
    po,
    role,
    t,
    language,
    orders,
}: {
    po: PurchaseOrder;
    role: Role;
    t: PurchasingText;
    language: "en" | "cs";
    orders: OrderBook;
}) {
    const editable = lockOf(po, role) === null;
    const columns = useMemo(() => lineColumns(t, editable), [t, editable]);
    const commit = useCallback<OnCellEditCommit<PoLine>>(
        ({ rowId, columnId, value }) => {
            if (columnId !== "qty" || typeof value !== "number") return;
            orders.update(new Set([po.id]), (order) => {
                const lines = order.lines.map((l) => (l.id === rowId ? { ...l, qty: value } : l));
                return { ...order, lines, total: totalOf(lines) };
            });
        },
        [orders, po.id],
    );
    return (
        <Box sx={{ p: 1.5, bgcolor: "action.hover" }}>
            <Grid<PoLine>
                data={po.lines as PoLine[]}
                columns={columns}
                getRowId={lineRowId}
                locale={language === "cs" ? csCZ : enUS}
                aria-label={\`\${t.grid.lines} \${po.id}\`}
                features={LINE_FEATURES}
                density="compact"
                rowHeight={LINE_ROW_PX}
                columnHeaderHeight={LINE_HEAD_PX}
                // A number sizes the scroll box, header included; the grid has no fit-to-rows height.
                height={LINE_HEAD_PX + po.lines.length * LINE_ROW_PX + 2}
                onCellEditCommit={commit}
            />
        </Box>
    );
}

/**
 * Purchase orders under a role: what each role may change, approve or send. Locked cells say why
 * on double-click, and the Access column says it for every row.
 */
export function OrdersView({
    orders,
    t,
    language,
    role,
    onRole,
    workspace,
    focus,
}: {
    orders: OrderBook;
    t: PurchasingText;
    language: "en" | "cs";
    role: Role;
    onRole: (role: Role) => void;
    workspace: AtlasWorkspace;
    focus: OrderFocus | null;
}): JSX.Element {
    const apiRef = useGridApiRef<PurchaseOrder>();
    const data = useSyncExternalStore(orders.subscribe, orders.getOrders);
    const columns = useMemo(() => orderColumns(t, role), [t, role]);
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
    const tag = language === "cs" ? "cs-CZ" : "en-US";

    // A new focus request selects the order and opens its lines in this render.
    const [seenFocus, setSeenFocus] = useState<OrderFocus | null>(null);
    if (focus !== seenFocus) {
        setSeenFocus(focus);
        if (focus) {
            setSelection({ [focus.id]: true });
            setExpanded(new Set([focus.id]));
        }
    }
    const served = useRef(0);
    useEffect(() => {
        if (!focus || served.current === focus.nonce) return;
        served.current = focus.nonce;
        apiRef.current?.setCellFocus(focus.id, "id");
    }, [focus, apiRef]);

    const money = new Intl.NumberFormat(tag, {
        style: "currency",
        currency: CURRENCY,
        maximumFractionDigits: 0,
    });

    const selected = data.filter((po) => selection[po.id]);
    const submittable = selected.filter((po) => canSubmit(po, role));
    const approvable = selected.filter((po) => canApprove(po, role));
    const sendable = selected.filter((po) => canSend(po, role));
    const overLimit = selected.filter(
        (po) => po.status === "submitted" && !canApprove(po, role) && APPROVAL_LIMIT[role] > 0,
    );

    const act = (targets: PurchaseOrder[], status: PoStatus) => {
        orders.update(new Set(targets.map((po) => po.id)), (po) => ({ ...po, status }));
        workspace.notify({
            text: t.orders.done(t.status[status], targets.length),
            tone: "success",
        });
        if (status === "approved" && overLimit.length > 0)
            workspace.notify({
                text: \`\${t.orders.overLimit(money.format(APPROVAL_LIMIT[role]))}: \${overLimit.length}\`,
                tone: "warning",
            });
        setSelection({});
    };

    const commit = useCallback<OnCellEditCommit<PurchaseOrder>>(
        ({ rowId, columnId, value }) => {
            orders.update(new Set([rowId]), (po) => {
                // An edit reopens a rejected order as a draft.
                const status = po.status === "rejected" ? "draft" : po.status;
                if (columnId === "needBy" && value instanceof Date)
                    return { ...po, needBy: value, status };
                if (columnId === "priority" && (value === "normal" || value === "rush"))
                    return { ...po, priority: value, status };
                if (columnId === "note") return { ...po, note: String(value ?? ""), status };
                return po;
            });
        },
        [orders],
    );

    const explainLock = useCallback(
        (p: GridCellParams<PurchaseOrder>) => {
            const kind = lockOf(p.row, role);
            if (kind && p.column.columnDef.meta?.editable)
                workspace.notify({ text: lockText(t, p.row, kind), tone: "info" });
        },
        [role, t, workspace],
    );

    const renderLines = useCallback(
        (row: GridRow<PurchaseOrder>) => (
            <OrderLines po={row.original} role={role} t={t} language={language} orders={orders} />
        ),
        [role, t, language, orders],
    );

    return (
        <Stack sx={{ flex: 1, minHeight: 0, gap: 1 }}>
            <Stack direction="row" sx={{ gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                <Typography variant="body2" color="text.secondary" id="po-role">
                    {t.orders.role}
                </Typography>
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={role}
                    onChange={(_, next: Role | null) => next && onRole(next)}
                    aria-labelledby="po-role"
                >
                    {ROLES.map((r) => (
                        <ToggleButton key={r} value={r} sx={{ px: 1.5 }}>
                            {t.role[r]}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <Stack direction="row" sx={{ gap: 1, ml: "auto", flexWrap: "wrap" }}>
                    <Button
                        size="small"
                        startIcon={<UndoOutlined />}
                        onClick={() => apiRef.current?.undo()}
                    >
                        {t.orders.undo}
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        disabled={submittable.length === 0}
                        onClick={() => act(submittable, "submitted")}
                    >
                        {t.orders.submit}
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={approvable.length === 0}
                        onClick={() => act(approvable, "rejected")}
                    >
                        {t.orders.reject}
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        disabled={approvable.length === 0}
                        onClick={() => act(approvable, "approved")}
                    >
                        {t.orders.approve}
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        disabled={sendable.length === 0}
                        onClick={() => act(sendable, "sent")}
                    >
                        {t.orders.send}
                    </Button>
                </Stack>
            </Stack>
            <Grid<PurchaseOrder>
                data={data as PurchaseOrder[]}
                columns={columns}
                getRowId={poRowId}
                apiRef={apiRef}
                locale={language === "cs" ? csCZ : enUS}
                localeText={{ noRows: t.orders.noRows }}
                aria-label={t.grid.orders}
                features={FEATURES}
                height="100%"
                density="compact"
                initialColumnPinning={PINNING}
                rowSelection={selection}
                onRowSelectionChange={setSelection}
                detailPanelExpandedRowIds={expanded}
                onDetailPanelExpandedRowIdsChange={setExpanded}
                renderDetailPanel={renderLines}
                onCellEditCommit={commit}
                onCellDoubleClick={explainLock}
                cardLayout={480}
            />
        </Stack>
    );
}
`;export{e as default};