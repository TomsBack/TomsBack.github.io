var e=`// Scans the million customers by name, company and code for the workspace search. A newer query
// ends an older scan between slices.
import { CUSTOMER_COUNT, customer } from "../../data/entities";

interface Ask {
    readonly gen: number;
    readonly query: string;
    readonly limit: number;
}

const SLICE = 50_000;
let latest = 0;

const fold = (s: string) => s.normalize("NFD").replace(/\\p{M}/gu, "").toLowerCase();

self.onmessage = async (e: MessageEvent<Ask>) => {
    const { gen, query, limit } = e.data;
    latest = gen;
    const words = fold(query).split(/\\s+/).filter(Boolean);
    const hits: number[] = [];
    for (let start = 0; start < CUSTOMER_COUNT && hits.length < limit; start += SLICE) {
        // A slice boundary lets a newer query's message in.
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (latest !== gen) return;
        const end = Math.min(CUSTOMER_COUNT, start + SLICE);
        for (let id = start; id < end && hits.length < limit; id++) {
            const c = customer(id);
            const text = fold(\`\${c.name} \${c.company ?? ""} \${c.code}\`);
            if (words.every((w) => text.includes(w))) hits.push(id);
        }
    }
    self.postMessage({ gen, ids: hits });
};
`;export{e as default};