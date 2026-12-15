var e=`import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Typography,
} from "@mui/material";
import type { JSX } from "react";
import type { Product } from "./catalogData";
import { ProductImage } from "./productImage";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const count = new Intl.NumberFormat("en-US");

/** One product at a glance: a big picture, the price, stock and the whole description. */
export function QuickView({
    product,
    onClose,
    onAdd,
}: {
    product: Product | null;
    onClose: () => void;
    onAdd: (product: Product) => void;
}): JSX.Element {
    return (
        <Dialog open={!!product} onClose={onClose} maxWidth="sm" fullWidth>
            {product && (
                <>
                    <DialogTitle>{product.name}</DialogTitle>
                    <DialogContent>
                        <Stack direction="row" useFlexGap sx={{ gap: 3, flexWrap: "wrap" }}>
                            <ProductImage product={product} size="large" />
                            <Stack useFlexGap sx={{ gap: 1, flex: "1 1 200px", minWidth: 0 }}>
                                <Typography variant="h6" component="p">
                                    {usd.format(product.price)}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {product.brand} · {product.category} · {product.sku}
                                </Typography>
                                <Typography variant="body2">
                                    ★ {product.rating.toFixed(1)} ({count.format(product.reviews)})
                                </Typography>
                                <Typography variant="body2">
                                    {product.stock > 0
                                        ? \`In stock: \${count.format(product.stock)}\`
                                        : "Out of stock"}
                                </Typography>
                                <Typography variant="body2">{product.description}</Typography>
                            </Stack>
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={onClose}>Close</Button>
                        <Button
                            variant="contained"
                            disabled={product.stock === 0}
                            onClick={() => onAdd(product)}
                        >
                            Add to cart
                        </Button>
                    </DialogActions>
                </>
            )}
        </Dialog>
    );
}
`;export{e as default};