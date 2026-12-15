var e=`import { hash01, REGION_OF, REGIONS, supplier, SUPPLIER_COUNT } from "../../data/entities";

/** One delivery received from a supplier: when, how late and what it cost. */
export interface Delivery {
    readonly id: number;
    readonly region: (typeof REGIONS)[number];
    readonly country: string;
    readonly supplier: string;
    readonly date: Date;
    /** 1 when it arrived by the promised day, else 0, so an average is the on-time share. */
    readonly onTime: number;
    readonly leadDays: number;
    readonly spend: number;
}

const SEED = 83;
export const SCORED_SUPPLIERS = 400;
const PER_SUPPLIER = 120;
export const DELIVERY_COUNT = SCORED_SUPPLIERS * PER_SUPPLIER;
const SLICE = 6_000;
const DAY_MS = 86_400_000;
export const scoredSupplierId = (i: number): number =>
    Math.floor((i * SUPPLIER_COUNT) / SCORED_SUPPLIERS);

function delivery(i: number, from: number, span: number): Delivery {
    const sIndex = Math.floor(i / PER_SUPPLIER);
    const s = supplier(scoredSupplierId(sIndex));
    const h = (salt: number) => hash01(SEED, i, salt);
    // Each supplier has its own reliability; deliveries scatter around it.
    const reliability = 0.55 + hash01(SEED, sIndex, 9) * 0.43;
    const late = h(2) > reliability;
    return {
        id: i,
        region: REGION_OF[s.country],
        country: s.country,
        supplier: s.name,
        date: new Date(from + Math.floor(h(1) * span) * DAY_MS),
        onTime: late ? 0 : 1,
        leadDays: Math.max(
            1,
            Math.round(s.leadTimeDays * (0.8 + h(3) * 0.4) + (late ? 1 + h(4) * 9 : 0)),
        ),
        spend: Math.round((400 + h(5) ** 2 * 24_000) * 100) / 100,
    };
}

let cached: Promise<Delivery[]> | null = null;

/** Two years of deliveries up to \`today\`, built in slices so no task runs long. */
export function loadDeliveries(
    today: number,
    onProgress?: (share: number) => void,
): Promise<Delivery[]> {
    cached ??= (async () => {
        const start = new Date(today);
        const from = Date.UTC(start.getUTCFullYear() - 1, 0, 1);
        const span = Math.floor((today - from) / DAY_MS) + 1;
        const rows: Delivery[] = new Array(DELIVERY_COUNT);
        for (let i = 0; i < DELIVERY_COUNT; i++) {
            rows[i] = delivery(i, from, span);
            if ((i + 1) % SLICE === 0) {
                onProgress?.((i + 1) / DELIVERY_COUNT);
                await new Promise<void>((resolve) => setTimeout(resolve, 0));
            }
        }
        return rows;
    })();
    return cached;
}
`;export{e as default};