var e=`import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import FlagIcon from "@mui/icons-material/Flag";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import QueryStatsIcon from "@mui/icons-material/QueryStats";
import { useCallback, useRef, useState } from "react";

import Grid, {
    dateColumn,
    numberColumn,
    statusColumn,
    textColumn,
    type GridApi,
    type GridColumnDef,
    type GridGetColumnMenuItems,
    type GridGetContextMenuItems,
    type HeaderActionsConfig,
} from "../../../index";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";

interface Order {
    id: number;
    customer: string;
    city: string;
    total: number;
    status: Status;
    placed: Date;
}

const STATUSES = ["Pending", "Shipped", "Delivered", "Cancelled"] as const;
type Status = (typeof STATUSES)[number];
const CUSTOMERS = ["Acme", "Globex", "Initech", "Umbrella", "Hooli", "Stark", "Wayne", "Wonka"];
const CITIES = ["Austin", "Denver", "Boston", "Seattle", "Chicago", "Miami"];
const DAY = 86_400_000;

const makeOrders = (): Order[] =>
    Array.from({ length: 1_000 }, (_, i) => ({
        id: 10_001 + i,
        customer: CUSTOMERS[(i * 7) % CUSTOMERS.length],
        city: CITIES[(i * 5) % CITIES.length],
        total: 40 + ((i * 7_919) % 4_960),
        status: STATUSES[(i * 3) % STATUSES.length],
        placed: new Date(Date.UTC(2026, 0, 1) + ((i * 37) % 340) * DAY),
    }));

const columns: GridColumnDef<Order>[] = [
    numberColumn("id", {
        header: "Order",
        size: 100,
        locale: "en-US",
        format: { useGrouping: false },
    }),
    textColumn("customer", { size: 140 }),
    textColumn("city", { size: 120 }),
    numberColumn("total", {
        size: 120,
        locale: "en-US",
        format: { style: "currency", currency: "USD" },
    }),
    statusColumn("status", {
        size: 130,
        colors: { Pending: "warning", Shipped: "info", Delivered: "success", Cancelled: "error" },
    }),
    dateColumn("placed", { size: 130, locale: "en-US" }),
];

type Menus = "built-in" | "custom" | "none";
const MENUS: readonly { value: Menus; label: string }[] = [
    { value: "built-in", label: "Built-in" },
    { value: "custom", label: "Custom" },
    { value: "none", label: "None" },
];
type Buttons = "menu" | "inline";
const BUTTONS: readonly { value: Buttons; label: string }[] = [
    { value: "menu", label: "In the menu" },
    { value: "inline", label: "On the header" },
];

const orderId = (o: Order) => String(o.id);
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default function MenusDemo() {
    const [rows] = useState(makeOrders);
    const [menus, setMenus] = useState<Menus>("custom");
    const [buttons, setButtons] = useState<Buttons>("menu");
    const [opened, setOpened] = useState("None");
    const [summary, setSummary] = useState("None");
    const apiRef = useRef<GridApi<Order>>(null);

    const setStatus = useCallback((ids: readonly string[], status: Status) => {
        apiRef.current?.updateRows(ids.map((id) => ({ id: Number(id), status })));
    }, []);

    const cellItems = useCallback<GridGetContextMenuItems<Order>>(
        ({ row, selection }, defaults) => {
            const ids =
                selection.type === "include" && selection.ids.includes(row.id)
                    ? selection.ids
                    : [row.id];
            const label = ids.length > 1 ? \`\${ids.length} orders\` : \`Order \${row.original.id}\`;
            return [
                {
                    id: "open",
                    label: "Open order",
                    icon: <OpenInNewIcon fontSize="small" />,
                    shortcut: "Enter",
                    onClick: () => setOpened(\`Order \${row.original.id}\`),
                },
                {
                    id: "status",
                    label: \`Status of \${label}\`,
                    icon: <FlagIcon fontSize="small" />,
                    children: STATUSES.map((status) => ({
                        id: \`status-\${status}\`,
                        label: status,
                        disabled: ids.length === 1 && row.original.status === status,
                        onClick: () => setStatus(ids, status),
                    })),
                },
                "divider",
                ...defaults.filter((item) => item !== "export"),
            ];
        },
        [setStatus],
    );

    const columnItems = useCallback<GridGetColumnMenuItems<Order>>(
        ({ column, table }, defaults) => [
            {
                id: "summary",
                label: "Column summary",
                icon: <QueryStatsIcon fontSize="small" />,
                onClick: () => {
                    const values = table
                        .getFilteredRowModel()
                        .rows.map((r) => r.getValue<unknown>(column.id));
                    const distinct = new Set(values.map(String)).size;
                    const numbers = values.filter((v): v is number => typeof v === "number");
                    const sum = numbers.reduce((a, b) => a + b, 0);
                    setSummary(
                        numbers.length && column.id === "total"
                            ? \`\${column.id}: \${usd.format(sum)} total\`
                            : \`\${column.id}: \${distinct} distinct\`,
                    );
                },
            },
            {
                id: "copy-name",
                label: "Copy column name",
                icon: <ContentCopyIcon fontSize="small" />,
                onClick: () => void navigator.clipboard?.writeText(column.id),
            },
            "divider",
            ...defaults,
        ],
        [],
    );

    const off = () => [];
    const headerActions: HeaderActionsConfig = {
        sort: buttons,
        filter: buttons,
        pin: buttons,
        group: buttons,
    };

    return (
        <>
            <ControlBar>
                <Choices label="Menus" value={menus} options={MENUS} onChange={setMenus} />
                <Choices
                    label="Header buttons"
                    value={buttons}
                    options={BUTTONS}
                    onChange={setButtons}
                />
                <ValueRow label="Opened" value={opened} />
                <ValueRow label="Summary" value={summary} />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={orderId}
                apiRef={apiRef}
                getContextMenuItems={
                    menus === "custom" ? cellItems : menus === "none" ? off : undefined
                }
                getColumnMenuItems={
                    menus === "custom" ? columnItems : menus === "none" ? off : undefined
                }
                headerActions={headerActions}
                initialPageSize={25}
                height={520}
            />
        </>
    );
}
`;export{e as default};