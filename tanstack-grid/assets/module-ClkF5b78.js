var e=`import TableViewIcon from "@mui/icons-material/TableView";

import type { AtlasModule, AtlasSearchHit } from "../../contract";

// English names for search: the module's dictionary loads with the view, not here.
const SHEETS = [
    { sheet: "forecast", title: "Forecast 2027", words: "forecast plan sales budget prognóza" },
    { sheet: "products", title: "Products", words: "products sku price catalog produkty" },
    { sheet: "suppliers", title: "Suppliers", words: "suppliers vendors lead time dodavatelé" },
    { sheet: "warehouses", title: "Warehouses", words: "warehouses sites sklady" },
    { sheet: "customers", title: "Customers", words: "customers clients credit zákazníci" },
    { sheet: "stock", title: "Stock levels", words: "stock inventory on hand zásoby" },
] as const;

export const module: AtlasModule = {
    id: "studio",
    title: { en: "Data studio", cs: "Studio" },
    description: {
        en: "Sheets, formulas, imports and version compare",
        cs: "Listy, vzorce, importy a porovnání verzí",
    },
    icon: TableViewIcon,
    order: 60,
    load: () => import("./StudioView"),
    urlKeys: ["sheet"],
    commands: [
        {
            id: "studio.forecast",
            title: { en: "Sales forecast sheet", cs: "List prognózy prodeje" },
            keywords: ["forecast", "formulas", "sheet"],
            run: (workspace) => workspace.open({ module: "studio", params: { sheet: "forecast" } }),
        },
        {
            id: "studio.products",
            title: { en: "Products sheet", cs: "List produktů" },
            keywords: ["products", "sheet", "compare", "versions"],
            run: (workspace) => workspace.open({ module: "studio", params: { sheet: "products" } }),
        },
        {
            id: "studio.stock",
            title: { en: "Stock levels sheet", cs: "List stavu zásob" },
            keywords: ["stock", "inventory", "600000"],
            run: (workspace) => workspace.open({ module: "studio", params: { sheet: "stock" } }),
        },
    ],
    search: async (query, signal) => {
        const q = query.trim().toLowerCase();
        if (!q || signal.aborted) return [];
        return SHEETS.filter((s) => s.title.toLowerCase().includes(q) || s.words.includes(q)).map(
            (s): AtlasSearchHit => ({
                title: s.title,
                subtitle: "Data studio",
                link: { module: "studio", params: { sheet: s.sheet } },
            }),
        );
    },
};
`;export{e as default};