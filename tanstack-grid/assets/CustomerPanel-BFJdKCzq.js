var e=`import OrdersIcon from "@mui/icons-material/ReceiptLongOutlined";
import {
    Avatar,
    Box,
    Button,
    Chip,
    LinearProgress,
    Link,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableRow,
    Typography,
} from "@mui/material";
import { memo, useMemo, type JSX } from "react";
import {
    currencyColumn,
    dateColumn,
    Grid,
    numberColumn,
    statusColumn,
    textColumn,
    type GridColumnDef,
} from "../../../../../index";
import type { AtlasWorkspace } from "../../contract";
import { languageTag } from "../../shell/language";
import { type CustomerOrder, type CustomerRow, recentOrders } from "./customerRow";
import { customersText } from "./customersText";

const ORDER_COLORS = {
    Delivered: "success",
    Shipped: "info",
    Packing: "warning",
    Cancelled: "default",
} as const;
const PANEL_FEATURES = {
    toolbar: false,
    pagination: false,
    groupingZone: false,
    selectionColumn: false,
} as const;

interface PanelProps {
    row: CustomerRow;
    workspace: AtlasWorkspace;
}

/** A customer's profile and latest orders, under its row. */
export const CustomerPanel = memo(function CustomerPanel({
    row,
    workspace,
}: PanelProps): JSX.Element {
    const text = customersText(workspace.language);
    const tag = languageTag(workspace.language);
    const money = new Intl.NumberFormat(tag, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    });
    const orders = useMemo(() => recentOrders(row), [row]);
    const columns = useMemo<GridColumnDef<CustomerOrder>[]>(
        () => [
            textColumn<CustomerOrder>("id", { header: text.order, size: 120 }),
            dateColumn<CustomerOrder>("placed", { header: text.placed, size: 120 }),
            numberColumn<CustomerOrder>("items", { header: text.items, size: 80 }),
            currencyColumn<CustomerOrder>("total", { header: text.total, size: 110 }),
            statusColumn<CustomerOrder>("status", {
                header: text.status,
                size: 120,
                colors: ORDER_COLORS,
                labels: text.orderStatus,
            }),
        ],
        [text],
    );
    const used = row.creditLimit > 0 ? row.balance / row.creditLimit : 0;
    const initials = row.name
        .split(" ")
        .map((w) => w[0])
        .join("");
    const facts: [string, string][] = [
        [text.segment, text.segments[row.segment] ?? row.segment],
        [text.country, \`\${row.country}, \${text.regions[row.region] ?? row.region}\`],
        [text.since, row.since.toLocaleDateString(tag, { dateStyle: "medium" })],
        [text.owner, row.owner],
        [text.balance, money.format(row.balance)],
    ];

    return (
        <Box
            sx={{
                display: "grid",
                gap: 2,
                p: 2,
                gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    md: "minmax(260px, 1fr) minmax(0, 2fr)",
                },
                bgcolor: "action.hover",
                height: "100%",
                boxSizing: "border-box",
            }}
        >
            <Paper
                variant="outlined"
                sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.5 }}
            >
                <Stack direction="row" sx={{ gap: 1.5, alignItems: "center" }}>
                    <Avatar sx={{ bgcolor: "primary.main" }}>{initials}</Avatar>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle1" component="h4" sx={{ fontWeight: 600 }}>
                            {row.name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {[row.code, row.company].filter(Boolean).join(" · ")}
                        </Typography>
                    </Box>
                    <Box sx={{ flex: 1 }} />
                    <Chip
                        size="small"
                        label={text.statuses[row.status] ?? row.status}
                        color={
                            row.status === "Active"
                                ? "success"
                                : row.status === "On hold"
                                  ? "warning"
                                  : "default"
                        }
                    />
                </Stack>
                <Table size="small" aria-label={text.profile}>
                    <TableBody>
                        {facts.map(([label, value]) => (
                            <TableRow key={label}>
                                <TableCell sx={{ pl: 0, color: "text.secondary", width: "45%" }}>
                                    {label}
                                </TableCell>
                                <TableCell sx={{ pr: 0 }}>{value}</TableCell>
                            </TableRow>
                        ))}
                        <TableRow>
                            <TableCell sx={{ pl: 0, color: "text.secondary" }}>
                                {text.contact}
                            </TableCell>
                            <TableCell sx={{ pr: 0, wordBreak: "break-all" }}>
                                <Link href={\`mailto:\${row.email}\`}>{row.email}</Link>
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
                {row.creditLimit > 0 ? (
                    <Box>
                        <Stack direction="row" sx={{ justifyContent: "space-between", mb: 0.5 }}>
                            <Typography variant="caption" color="text.secondary">
                                {text.used}
                            </Typography>
                            <Typography variant="caption">
                                {\`\${money.format(row.balance)} / \${money.format(row.creditLimit)}\`}
                            </Typography>
                        </Stack>
                        <LinearProgress
                            variant="determinate"
                            value={Math.min(100, used * 100)}
                            color={used > 1 ? "error" : used > 0.8 ? "warning" : "primary"}
                            aria-label={text.used}
                        />
                    </Box>
                ) : (
                    <Typography variant="caption" color="text.secondary">
                        {text.noLimit}
                    </Typography>
                )}
            </Paper>
            <Paper
                variant="outlined"
                sx={{ p: 2, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}
            >
                <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
                    <Typography
                        variant="subtitle1"
                        component="h4"
                        sx={{ fontWeight: 600, flex: 1 }}
                    >
                        {\`\${text.recentOrders} (\${orders.length} / \${row.orders.toLocaleString(tag)})\`}
                    </Typography>
                    <Button
                        size="small"
                        variant="contained"
                        startIcon={<OrdersIcon />}
                        onClick={() =>
                            workspace.open({ module: "orders", params: { customerId: row.id } })
                        }
                    >
                        {text.allOrders}
                    </Button>
                </Stack>
                {orders.length === 0 ? (
                    <Typography color="text.secondary">{text.noOrders}</Typography>
                ) : (
                    <Grid
                        data={orders}
                        columns={columns}
                        getRowId={(o) => o.id}
                        aria-label={text.recentOrders}
                        height={236}
                        features={PANEL_FEATURES}
                    />
                )}
            </Paper>
        </Box>
    );
});
`;export{e as default};