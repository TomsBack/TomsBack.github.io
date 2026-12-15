var e=`import { CATEGORIES, product, PRODUCT_COUNT, type Product } from "../../../data/entities";

/**
 * Reads a SKU as people type it: "OU-00012", "ou12" or a bare product number "12". The letters,
 * when given, must be the product's category code.
 */
export function productBySku(text: string): Product | null {
    const match = /^\\s*(?:([a-z]{2})\\s*-?\\s*)?0*(\\d{1,5})\\s*$/i.exec(text);
    if (!match) return null;
    const id = Number(match[2]);
    if (id >= PRODUCT_COUNT) return null;
    const p = product(id);
    if (match[1] && p.sku.slice(0, 2) !== match[1].toUpperCase()) return null;
    return p;
}

/** Category codes as the SKU starts with them, for the entry dialog's hint. */
export const SKU_PREFIXES = CATEGORIES.map((c) => c.name.slice(0, 2).toUpperCase());
`;export{e as default};