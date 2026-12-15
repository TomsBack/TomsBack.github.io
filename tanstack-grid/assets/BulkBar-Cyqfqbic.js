var e=`import BarChartOutlined from "@mui/icons-material/BarChartOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import RedoOutlined from "@mui/icons-material/RedoOutlined";
import UndoOutlined from "@mui/icons-material/UndoOutlined";
import { Button, ButtonGroup, IconButton, Menu, MenuItem, Stack, Tooltip } from "@mui/material";
import { useEffect, useState, type JSX, type RefObject } from "react";

import type { GridApi } from "../../../../../index";
import type { AtlasNotice } from "../../contract";
import { PRIORITIES, STATUSES, WAREHOUSE_NAMES, type Order } from "./data/orderModel";
import { changeOrders, type BulkChange } from "./data/ordersStore";
import type { OrdersWords } from "./i18n";

/** Most orders one bulk change reads and writes: a select-all past it asks for a narrower filter. */
const BULK_MAX = 50_000;

type MenuKind = "status" | "priority" | "warehouse";

interface Props {
    apiRef: RefObject<GridApi<Order> | null>;
    words: OrdersWords;
    /** Changes with the selection, so the count reads again. */
    tick: number;
    onChange: (change: BulkChange) => void;
    onStatus: (orders: readonly Order[], status: Order["status"]) => void;
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
    notify: (notice: AtlasNotice) => void;
}

/** Actions on the selected orders: status, priority, warehouse, paid, chart and export, with undo. */
export default function BulkBar({
    apiRef,
    words,
    tick,
    onChange,
    onStatus,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
    notify,
}: Props): JSX.Element {
    const { t } = words;
    const [count, setCount] = useState(0);
    const [menu, setMenu] = useState<{ kind: MenuKind; anchor: HTMLElement } | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- the grid owns the selection: read its count after each change
        setCount(apiRef.current?.getSelectedRowCount() ?? 0);
    }, [apiRef, tick]);

    /** The selected orders' rows, from the source when a select-all covers unloaded ones. */
    const selected = async (): Promise<Order[] | null> => {
        const api = apiRef.current;
        if (!api) return null;
        const n = api.getSelectedRowCount();
        if (n > BULK_MAX || n < 0) {
            notify({ text: words.f("tooMany", { max: BULK_MAX }), tone: "warning" });
            return null;
        }
        return (await api.fetchSelectedRows({ limit: BULK_MAX })).filter((o) => o.status);
    };

    const run = async (task: (orders: Order[]) => Promise<void> | void) => {
        setBusy(true);
        try {
            const orders = await selected();
            if (orders?.length) await task(orders);
        } catch (err) {
            notify({ text: (err as Error).message, tone: "error" });
        } finally {
            setBusy(false);
        }
    };

    const write = (values: Parameters<typeof changeOrders>[1], label: string) =>
        run(async (orders) => onChange(await changeOrders(orders, values, label)));

    const pick = (value: string) => {
        const kind = menu?.kind;
        setMenu(null);
        if (kind === "status") void run((orders) => onStatus(orders, value as Order["status"]));
        else if (kind === "priority")
            void write(
                { priority: value as Order["priority"] },
                words.f("priorityChange", { priority: words.v(value) }),
            );
        else if (kind === "warehouse")
            void write({ warehouse: value }, words.f("warehouseChange", { warehouse: value }));
    };

    const options: readonly string[] =
        menu?.kind === "status"
            ? STATUSES
            : menu?.kind === "priority"
              ? PRIORITIES
              : WAREHOUSE_NAMES;
    const open = (kind: MenuKind) => (e: React.MouseEvent<HTMLElement>) =>
        setMenu({ kind, anchor: e.currentTarget });
    const none = count === 0 || busy;

    return (
        <Stack direction="row" useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
            <ButtonGroup size="small" variant="outlined" disabled={none}>
                <Button onClick={open("status")}>{t.setStatus}</Button>
                <Button onClick={open("priority")}>{t.setPriority}</Button>
                <Button onClick={open("warehouse")}>{t.setWarehouse}</Button>
                <Button onClick={() => void write({ paid: true }, t.paidChange)}>
                    {t.markPaid}
                </Button>
                <Button onClick={() => void write({ paid: false }, t.unpaidChange)}>
                    {t.markUnpaid}
                </Button>
            </ButtonGroup>
            <Tooltip title={t.chartSelection}>
                <span>
                    <IconButton
                        size="small"
                        aria-label={t.chartSelection}
                        onClick={() => apiRef.current?.openChart({ dock: "floating" })}
                    >
                        <BarChartOutlined fontSize="small" />
                    </IconButton>
                </span>
            </Tooltip>
            <Tooltip title={t.exportSelection}>
                <span>
                    <IconButton
                        size="small"
                        aria-label={t.exportSelection}
                        disabled={none}
                        onClick={() =>
                            void apiRef.current?.exportRows("xlsx", {
                                onlySelected: true,
                                fileName: "orders",
                            })
                        }
                    >
                        <FileDownloadOutlined fontSize="small" />
                    </IconButton>
                </span>
            </Tooltip>
            <Tooltip title={t.undo}>
                <span>
                    <IconButton
                        size="small"
                        aria-label={t.undo}
                        disabled={!canUndo}
                        onClick={onUndo}
                    >
                        <UndoOutlined fontSize="small" />
                    </IconButton>
                </span>
            </Tooltip>
            <Tooltip title={t.redo}>
                <span>
                    <IconButton
                        size="small"
                        aria-label={t.redo}
                        disabled={!canRedo}
                        onClick={onRedo}
                    >
                        <RedoOutlined fontSize="small" />
                    </IconButton>
                </span>
            </Tooltip>
            <Menu open={menu !== null} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
                {options.map((value) => (
                    <MenuItem key={value} onClick={() => pick(value)}>
                        {words.v(value)}
                    </MenuItem>
                ))}
            </Menu>
        </Stack>
    );
}
`;export{e as default};