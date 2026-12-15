var e=`import { indexFields, setupIdbWorker } from "../../../../../worker";
import { customerRow, type CustomerRow } from "./customerRow";

// Each worker builds its own rows from their ids; nothing crosses from the main thread.
setupIdbWorker<CustomerRow>({
    loadBatch: (start, end) => {
        const rows = new Array<CustomerRow>(end - start);
        for (let i = start; i < end; i++) rows[i - start] = customerRow(i);
        return rows;
    },
    getRowId: (c) => c.id,
    skipThickStore: true,
    indexed: indexFields<CustomerRow>([
        "id",
        "code",
        "name",
        "company",
        "segment",
        "country",
        "region",
        "since",
        "creditLimit",
        "balance",
        "orders",
        "lastOrder",
        "status",
        "owner",
        "email",
        "rating",
    ]),
});
`;export{e as default};