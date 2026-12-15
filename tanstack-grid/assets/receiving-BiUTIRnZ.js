var e=`import { hash01, supplier, SUPPLIER_COUNT } from "../../data/entities";

export const DAYS = 7;
export type DayField = "d0" | "d1" | "d2" | "d3" | "d4" | "d5" | "d6";
export const DAY_FIELDS: readonly DayField[] = ["d0", "d1", "d2", "d3", "d4", "d5", "d6"];
const SEED = 89;
const SUPPLIERS_PER_WEEK = 12;
const DAY_MS = 86_400_000;

/** Pallets a supplier delivers on each day of one week; pinned rows hold the totals and capacity. */
export type ReceivingRow = {
    readonly id: string;
    readonly kind: "plan" | "planned" | "capacity";
    readonly supplier: string;
} & Readonly<Record<DayField, number>>;

/** Monday 00:00 UTC of the week holding \`time\`. */
export const mondayOf = (time: number): number => {
    const day = Math.floor(time / DAY_MS);
    // 1 Jan 1970 was a Thursday.
    return (day - ((day + 3) % 7)) * DAY_MS;
};

export const dayFieldIndex = (field: string): number => DAY_FIELDS.indexOf(field as DayField);

/** Dock capacity in pallets: weekdays full, Saturday a half shift, Sunday closed. */
export function capacityRow(warehouseId: number): ReceivingRow {
    const base = 30 + Math.round(hash01(SEED, warehouseId, 1) * 30);
    const half = Math.round(base / 2);
    return {
        id: "capacity",
        kind: "capacity",
        supplier: "",
        d0: base,
        d1: base,
        d2: base,
        d3: base,
        d4: base,
        d5: half,
        d6: 0,
    };
}

export function plannedRow(rows: readonly ReceivingRow[]): ReceivingRow {
    const sums = DAY_FIELDS.map((f) => rows.reduce((n, r) => n + r[f], 0));
    return {
        id: "planned",
        kind: "planned",
        supplier: "",
        d0: sums[0],
        d1: sums[1],
        d2: sums[2],
        d3: sums[3],
        d4: sums[4],
        d5: sums[5],
        d6: sums[6],
    };
}

export const rowTotal = (row: ReceivingRow): number => DAY_FIELDS.reduce((n, f) => n + row[f], 0);

function seededWeek(warehouseId: number, monday: number): ReceivingRow[] {
    const week = Math.floor(monday / (7 * DAY_MS));
    const rows: ReceivingRow[] = [];
    for (let i = 0; i < SUPPLIERS_PER_WEEK; i++) {
        const k = (warehouseId * 4096 + week) * 16 + i;
        const s = supplier(Math.floor(hash01(SEED, k, 2) * SUPPLIER_COUNT));
        const busy = hash01(SEED, k, 3);
        const pallets = (d: number) =>
            d === 6 || hash01(SEED, k * 8 + d, 4) > 0.45 + busy * 0.3
                ? 0
                : 1 + Math.floor(hash01(SEED, k * 8 + d, 5) * (d === 5 ? 4 : 9));
        rows.push({
            id: \`\${warehouseId}-\${week}-\${i}\`,
            kind: "plan",
            supplier: s.name,
            d0: pallets(0),
            d1: pallets(1),
            d2: pallets(2),
            d3: pallets(3),
            d4: pallets(4),
            d5: pallets(5),
            d6: 0,
        });
    }
    return rows;
}

/**
 * Spreads each supplier's pallets over the days with the most free dock capacity, keeping every
 * supplier's weekly total. Days without capacity get nothing.
 */
export function autoPlan(rows: readonly ReceivingRow[], capacity: ReceivingRow): ReceivingRow[] {
    const free = DAY_FIELDS.map((f) => capacity[f]);
    const planned = rows.map((r) => ({ ...r, d0: 0, d1: 0, d2: 0, d3: 0, d4: 0, d5: 0, d6: 0 }));
    // Largest deliveries first, one pallet at a time to the freest open day.
    const order = rows.map((r, i) => ({ i, total: rowTotal(r) })).sort((a, b) => b.total - a.total);
    for (const { i, total } of order) {
        for (let p = 0; p < total; p++) {
            let best = -1;
            for (let d = 0; d < DAYS; d++)
                if (capacity[DAY_FIELDS[d]] > 0 && (best < 0 || free[d] > free[best])) best = d;
            if (best < 0) break;
            free[best]--;
            const f = DAY_FIELDS[best];
            planned[i] = { ...planned[i], [f]: planned[i][f] + 1 };
        }
    }
    return planned;
}

/** Plans per warehouse and week; edits stay while the module is open. */
export class ReceivingPlans {
    private readonly plans = new Map<string, ReceivingRow[]>();

    get(warehouseId: number, monday: number): ReceivingRow[] {
        const key = \`\${warehouseId}:\${monday}\`;
        let rows = this.plans.get(key);
        if (!rows) {
            rows = seededWeek(warehouseId, monday);
            this.plans.set(key, rows);
        }
        return rows;
    }

    set(warehouseId: number, monday: number, rows: ReceivingRow[]): void {
        this.plans.set(\`\${warehouseId}:\${monday}\`, rows);
    }
}
`;export{e as default};