var e=`import { indexFields, setupIdbWorker } from "../../../worker";
import { type PivotSale, saleAt } from "./pivotSales";

// Each worker generates its own rows; nothing crosses from the main thread.
setupIdbWorker<PivotSale>({
    loadBatch: (start, end) => {
        const rows = new Array<PivotSale>(end - start);
        for (let i = start; i < end; i++) rows[i - start] = saleAt(i);
        return rows;
    },
    getRowId: (s) => s.id,
    indexed: indexFields<PivotSale>([
        "id",
        "region",
        "country",
        "category",
        "product",
        "channel",
        "quantity",
        "price",
        "revenue",
        "date",
    ]),
});
`;export{e as default};