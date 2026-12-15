var e=`// Planned warehouse use per ISO week of this year, in percent of each warehouse's pallet places.
import { hash01, WAREHOUSES } from "../../data/entities";

export const WEEKS = 52;

export interface CapacityRow {
    readonly id: string;
    readonly warehouseId: number;
    readonly warehouse: string;
    readonly region: string;
    readonly country: string;
    readonly pallets: number;
    /** Percent used, one per week. */
    readonly weeks: readonly number[];
    readonly peak: number;
}

const SEED = 53;

/** Week \`week\` (1 to 52) of \`warehouseId\`, before the volume change. */
export function plannedUse(warehouseId: number, week: number): number {
    const region = WAREHOUSES[warehouseId].region;
    const base = 52 + hash01(SEED, warehouseId, 1) * 18;
    const season = 14 * Math.sin((2 * Math.PI * (week - 14)) / WEEKS);
    // Year-end peak in Europe and the Americas, a new-year peak in Asia Pacific.
    const peak =
        region === "Asia Pacific"
            ? week >= 3 && week <= 7
                ? 16
                : 0
            : week >= 45 && week <= 51
              ? 12 + (week - 45) * 2.5
              : 0;
    const noise = (hash01(SEED, warehouseId * 64 + week, 2) - 0.5) * 12;
    return base + season + peak + noise;
}

export function capacityRows(volumePct: number): CapacityRow[] {
    const factor = 1 + volumePct / 100;
    return WAREHOUSES.map((w) => {
        const weeks = Array.from({ length: WEEKS }, (_, i) =>
            Math.max(0, Math.round(plannedUse(w.id, i + 1) * factor)),
        );
        return {
            id: \`wh-\${w.id}\`,
            warehouseId: w.id,
            warehouse: w.name,
            region: w.region,
            country: w.country,
            pallets: 8000 + Math.round(hash01(SEED, w.id, 3) * 32) * 500,
            weeks,
            peak: Math.max(...weeks),
        };
    });
}

/** Every warehouse's week averaged, and their places summed. */
export function averageRow(rows: readonly CapacityRow[], label: string): CapacityRow {
    const weeks = Array.from({ length: WEEKS }, (_, i) =>
        Math.round(rows.reduce((sum, r) => sum + r.weeks[i], 0) / Math.max(1, rows.length)),
    );
    return {
        id: "average",
        warehouseId: -1,
        warehouse: label,
        region: "",
        country: "",
        pallets: rows.reduce((sum, r) => sum + r.pallets, 0),
        weeks,
        peak: Math.max(...weeks),
    };
}

/** ISO week of \`date\`, 1 to 53. */
export function isoWeek(date: Date): number {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - day);
    const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
    return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/** Monday of ISO week \`week\` of \`year\`. */
export function weekStart(year: number, week: number): Date {
    const jan4 = new Date(year, 0, 4);
    const monday = new Date(jan4);
    monday.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (week - 1) * 7);
    return monday;
}

export const weekField = (week: number): string => \`w\${week}\`;
export const fieldWeek = (field: string): number | null => {
    const m = /^w(\\d+)$/.exec(field);
    return m ? Number(m[1]) : null;
};
`;export{e as default};