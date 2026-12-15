var e=`import CloseIcon from "@mui/icons-material/Close";
import {
    Box,
    Chip,
    Divider,
    Drawer,
    IconButton,
    List,
    ListItem,
    ListItemText,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";
import { useMemo, type JSX } from "react";

import {
    type HistoryEntry,
    LOW_STOCK,
    money,
    pastHistory,
    type Product,
    thumbnail,
} from "./catalog";

const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });
const count = new Intl.NumberFormat("en-US");

const stockChip = (stock: number) =>
    stock === 0 ? (
        <Chip size="small" color="error" label="Out of stock" />
    ) : stock <= LOW_STOCK ? (
        <Chip size="small" color="warning" label="Low stock" />
    ) : null;

/** A product's fields, variants and change history, at the right edge. */
export function ProductDrawer({
    product,
    session,
    onClose,
}: {
    product: Product | null;
    /** This session's changes to the product, newest first. */
    session: readonly HistoryEntry[];
    onClose: () => void;
}): JSX.Element {
    const history = useMemo(
        () => (product ? [...session, ...pastHistory(product)] : []),
        [product, session],
    );
    return (
        <Drawer
            anchor="right"
            open={!!product}
            onClose={onClose}
            slotProps={{ paper: { sx: { width: 420, maxWidth: "100vw" } } }}
        >
            {product && (
                <Box component="section" aria-label="Product details" sx={{ p: 2.5 }}>
                    <Stack direction="row" sx={{ gap: 2, alignItems: "center" }}>
                        <img
                            src={thumbnail(product.category, product.color)}
                            alt=""
                            width={64}
                            height={64}
                        />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="h6" component="h2" noWrap>
                                {product.name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {product.sku} · {product.category}
                            </Typography>
                        </Box>
                        <IconButton aria-label="Close details" onClick={onClose}>
                            <CloseIcon />
                        </IconButton>
                    </Stack>
                    <Stack direction="row" sx={{ gap: 1, mt: 2, flexWrap: "wrap" }}>
                        <Chip
                            size="small"
                            label={product.status}
                            color={product.status === "Active" ? "success" : "default"}
                            variant={product.status === "Draft" ? "outlined" : "filled"}
                        />
                        {stockChip(product.stock)}
                    </Stack>
                    <Stack direction="row" sx={{ gap: 4, mt: 2 }}>
                        <Box>
                            <Typography variant="caption" color="text.secondary">
                                {product.variants ? "Price from" : "Price"}
                            </Typography>
                            <Typography variant="h6">{money.format(product.price)}</Typography>
                        </Box>
                        <Box>
                            <Typography variant="caption" color="text.secondary">
                                Stock
                            </Typography>
                            <Typography variant="h6">{count.format(product.stock)}</Typography>
                        </Box>
                    </Stack>
                    {product.variants && (
                        <>
                            <Typography variant="subtitle2" sx={{ mt: 3, mb: 0.5 }}>
                                Variants
                            </Typography>
                            <Table size="small" aria-label="Variants">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Variant</TableCell>
                                        <TableCell>SKU</TableCell>
                                        <TableCell align="right">Price</TableCell>
                                        <TableCell align="right">Stock</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {product.variants.map((v) => (
                                        <TableRow key={v.id}>
                                            <TableCell>{v.name}</TableCell>
                                            <TableCell>{v.sku}</TableCell>
                                            <TableCell align="right">
                                                {money.format(v.price)}
                                            </TableCell>
                                            <TableCell align="right">
                                                {count.format(v.stock)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </>
                    )}
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="subtitle2">History</Typography>
                    <List dense aria-label="History">
                        {history.map((h, i) => (
                            <ListItem key={i} disableGutters>
                                <ListItemText
                                    primary={h.what}
                                    secondary={\`\${when.format(h.at)} · \${h.who}\`}
                                />
                            </ListItem>
                        ))}
                    </List>
                </Box>
            )}
        </Drawer>
    );
}
`;export{e as default};