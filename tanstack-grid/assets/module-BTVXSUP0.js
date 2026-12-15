var e=`import Inventory2Icon from "@mui/icons-material/Inventory2";

import type { AtlasModule } from "../../contract";

export const module: AtlasModule = {
    id: "catalog",
    title: { en: "Catalog", cs: "Katalog" },
    description: {
        en: "50,000 products with pictures, prices and stock",
        cs: "50 000 produktů s obrázky, cenami a zásobami",
    },
    icon: Inventory2Icon,
    order: 30,
    load: () => import("./CatalogView"),
    urlKeys: ["view"],
    commands: [
        {
            id: "catalog.low",
            title: { en: "Low stock products", cs: "Produkty s nízkými zásobami" },
            keywords: ["stock", "low", "reorder", "catalog"],
            run: (workspace) => workspace.open({ module: "catalog", params: { filter: "low" } }),
        },
        {
            id: "catalog.cards",
            title: { en: "Catalog cards", cs: "Katalog v kartách" },
            keywords: ["cards", "pictures", "catalog"],
            run: (workspace) => workspace.open({ module: "catalog", params: { view: "cards" } }),
        },
    ],
    search: async (query, signal) => {
        const { searchProducts } = await import("./catalogData");
        const hits = await searchProducts(query, signal);
        return hits.map((p) => ({
            title: p.name,
            subtitle: \`\${p.sku}, \${p.category}\`,
            link: { module: "catalog", params: { productId: p.id } },
        }));
    },
};
`;export{e as default};