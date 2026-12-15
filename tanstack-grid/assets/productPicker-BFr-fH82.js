var e=`import { Autocomplete, TextField } from "@mui/material";
import { useEffect, useRef, useState, type JSX, type KeyboardEvent } from "react";
import type { GridRenderEditCellParams } from "../../../index";
import { type Line, type Product, searchProducts } from "./catalog";

const label = (p: Product) => \`\${p.sku} \${p.name}\`;

/**
 * The Product editor (\`renderEditCell\`): type-ahead over the catalog server. Picking a product
 * saves it and moves to Qty; in line mode \`onPick\` fills the line's other fields instead.
 */
export function ProductPicker({
    params,
    catalog,
    onPick,
}: {
    params: GridRenderEditCellParams<Line>;
    catalog: readonly Product[];
    /** Line mode: the row stays open, so the picker sets the other fields' drafts. */
    onPick?: (product: Product) => void;
}): JSX.Element {
    const value = params.value as Product | null;
    const [input, setInput] = useState(() => params.typedText ?? (value ? label(value) : ""));
    const [results, setResults] = useState<{ query: string; found: Product[] } | null>(null);
    const highlighted = useRef<Product | null>(null);
    const searching = !(value && input === label(value));
    const loading = searching && results?.query !== input;
    const options = searching ? (results?.found ?? []) : value ? [value] : [];

    useEffect(() => {
        if (!searching) return;
        const abort = new AbortController();
        searchProducts(catalog, input, abort.signal).then(
            (found) => setResults({ query: input, found }),
            () => {},
        );
        return () => abort.abort();
    }, [catalog, input, searching]);

    const pick = (product: Product | null, move: "right" | "down" | null) => {
        if (!product) return;
        if (onPick) {
            params.setValue(product);
            onPick(product);
        } else void params.commit({ value: product, move });
    };

    // Escape leaves the line as it was, even with the list open. Tab takes the highlighted
    // product, as Enter does; the grid then moves on.
    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
            event.preventDefault();
            params.cancel();
            return;
        }
        if (event.key !== "Tab" || event.shiftKey || !highlighted.current) return;
        if (highlighted.current === value) return;
        event.preventDefault();
        pick(highlighted.current, onPick ? null : "right");
    };

    return (
        <Autocomplete<Product, false, false, false>
            fullWidth
            size="small"
            openOnFocus
            readOnly={params.pending}
            options={options}
            loading={loading}
            value={value}
            inputValue={input}
            filterOptions={(o) => o}
            getOptionLabel={label}
            isOptionEqualToValue={(a, b) => a.sku === b.sku}
            autoHighlight
            onInputChange={(_, text, reason) => {
                if (reason !== "reset") setInput(text);
            }}
            onHighlightChange={(_, option) => {
                highlighted.current = option;
            }}
            onChange={(_, product) => pick(product, "right")}
            noOptionsText={loading ? "Searching" : "No products"}
            slotProps={{ popper: { sx: { minWidth: 360 } } }}
            renderInput={(field) => (
                <TextField
                    {...field}
                    // oxlint-disable-next-line jsx-a11y/no-autofocus -- the editor takes focus when it opens
                    autoFocus={params.hasFocus}
                    variant="standard"
                    placeholder="SKU or name"
                    onKeyDown={onKeyDown}
                    slotProps={{
                        ...field.slotProps,
                        htmlInput: { ...field.slotProps.htmlInput, "aria-label": params.label },
                        input: { ...field.slotProps.input, disableUnderline: true },
                    }}
                />
            )}
        />
    );
}
`;export{e as default};