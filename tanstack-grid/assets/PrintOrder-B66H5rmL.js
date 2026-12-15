var e=`import PrintOutlined from "@mui/icons-material/PrintOutlined";
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    Divider,
    GlobalStyles,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import { useMemo, type JSX } from "react";

import { customer, product, WAREHOUSES } from "../../data/entities";
import { lineAmount, linesTotal, orderNumber, type Order } from "./data/orderModel";
import { linesOf } from "./data/ordersStore";
import type { OrdersWords } from "./i18n";

const PRINT_CLASS = "atlas-print-order";

// Printing shows the confirmation alone, in black on white, whatever the theme.
const PRINT_STYLES = {
    "@media print": {
        "body *": { visibility: "hidden" },
        [\`.\${PRINT_CLASS}, .\${PRINT_CLASS} *\`]: { visibility: "visible", color: "#000 !important" },
        [\`.\${PRINT_CLASS}\`]: { position: "fixed", inset: 0, padding: "16mm", background: "#fff" },
    },
} as const;

/** An order confirmation to print: Meridian's header, the customer, every line and the total. */
export default function PrintOrder({
    order,
    words,
    onClose,
}: {
    order: Order;
    words: OrdersWords;
    onClose: () => void;
}): JSX.Element {
    const { t } = words;
    const lines = useMemo(() => linesOf(order), [order]);
    const c = customer(order.customerId);
    const from = WAREHOUSES.find((w) => w.name === order.warehouse);

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="md">
            <GlobalStyles styles={PRINT_STYLES} />
            <DialogContent>
                <Box className={PRINT_CLASS} sx={{ fontVariantNumeric: "tabular-nums" }}>
                    <Stack direction="row" sx={{ justifyContent: "space-between", mb: 2 }}>
                        <Box>
                            <Typography variant="h5" component="h2">
                                {t.company}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {t.invoice}
                            </Typography>
                        </Box>
                        <Box sx={{ textAlign: "right" }}>
                            <Typography variant="h6" component="p">
                                {orderNumber(order.id)}
                            </Typography>
                            <Typography variant="body2">
                                {words.date.format(order.orderDate)}
                            </Typography>
                        </Box>
                    </Stack>
                    <Stack direction="row" useFlexGap sx={{ gap: 6, mb: 2 }}>
                        <Box>
                            <Typography variant="overline">{t.billTo}</Typography>
                            <Typography variant="body2">{c.name}</Typography>
                            {c.company && <Typography variant="body2">{c.company}</Typography>}
                            <Typography variant="body2">{\`\${c.code}, \${words.v(c.country)}\`}</Typography>
                        </Box>
                        <Box>
                            <Typography variant="overline">{t.shipFrom}</Typography>
                            <Typography variant="body2">{order.warehouse}</Typography>
                            {from && (
                                <Typography variant="body2">{words.v(from.country)}</Typography>
                            )}
                            <Typography variant="body2">{words.v(order.priority)}</Typography>
                        </Box>
                    </Stack>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>{t.sku}</TableCell>
                                <TableCell>{t.product}</TableCell>
                                <TableCell align="right">{t.quantity}</TableCell>
                                <TableCell align="right">{t.unitPrice}</TableCell>
                                <TableCell align="right">{t.discount}</TableCell>
                                <TableCell align="right">{t.amount}</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {lines.map((l) => {
                                const p = product(l.productId);
                                return (
                                    <TableRow key={l.lineId}>
                                        <TableCell>{p.sku}</TableCell>
                                        <TableCell>{p.name}</TableCell>
                                        <TableCell align="right">
                                            {words.int.format(l.quantity)}
                                        </TableCell>
                                        <TableCell align="right">
                                            {words.money.format(l.unitPrice)}
                                        </TableCell>
                                        <TableCell align="right">{\`\${l.discount} %\`}</TableCell>
                                        <TableCell align="right">
                                            {words.money.format(lineAmount(l))}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                    <Divider sx={{ my: 1 }} />
                    <Stack direction="row" sx={{ justifyContent: "flex-end", gap: 4 }}>
                        <Typography variant="subtitle1" component="p">
                            {\`\${t.orderTotal}: \${words.money.format(linesTotal(lines))}\`}
                        </Typography>
                    </Stack>
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t.close}</Button>
                <Button
                    variant="contained"
                    startIcon={<PrintOutlined />}
                    onClick={() => window.print()}
                >
                    {t.printNow}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
`;export{e as default};