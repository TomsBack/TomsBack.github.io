var e=`// Shipments and their live feed: a stable baseline from each index, then a stream of changes.
import {
    customer,
    CUSTOMER_COUNT,
    hash01,
    product,
    PRODUCT_COUNT,
    supplier,
    SUPPLIER_COUNT,
    WAREHOUSES,
} from "../../data/entities";

export const SHIPMENT_COUNT = 20_000;
export const STATUSES = [
    "planned",
    "loading",
    "transit",
    "customs",
    "delayed",
    "delivered",
] as const;
export type ShipmentStatus = (typeof STATUSES)[number];
export const MODES = ["road", "rail", "sea", "air"] as const;
export type ShipmentMode = (typeof MODES)[number];
export const CARRIERS = [
    "Meridian Freight",
    "Northline",
    "Bluepath Cargo",
    "Coastal Haul",
    "Swiftway",
] as const;
/** Checkpoints along every route, in order; the scan index points into them. */
export const CHECKPOINT_COUNT = 5;

// Bits of the fields the last update changed, so the grid flashes only those cells.
export const CHANGED_STATUS = 1;
export const CHANGED_PROGRESS = 2;
export const CHANGED_ETA = 4;
export const CHANGED_TEMP = 8;
export const CHANGED_SCAN = 16;

export const DAY_MS = 86_400_000;
const TEMP_HISTORY = 16;
const COLD_MAX_C = 8;
const SEED = 41;

export interface Shipment {
    readonly id: string;
    readonly index: number;
    readonly inbound: boolean;
    readonly warehouseId: number;
    readonly warehouse: string;
    readonly region: string;
    /** A customer id for outbound shipments, a supplier id for inbound ones. */
    readonly partnerId: number;
    readonly partner: string;
    readonly country: string;
    readonly carrier: string;
    readonly mode: ShipmentMode;
    readonly productId: number;
    readonly sku: string;
    readonly units: number;
    readonly weightKg: number;
    readonly coldChain: boolean;
    readonly status: ShipmentStatus;
    readonly progress: number;
    /** Departure and planned arrival, in days from today (whole and part days). */
    readonly departDay: number;
    readonly plannedDay: number;
    readonly delayMin: number;
    readonly eta: Date;
    readonly tempC: number | null;
    readonly temps: readonly number[] | null;
    readonly scan: number;
    readonly changed: number;
}

export const shipmentId = (index: number): string => \`SH-\${String(index).padStart(7, "0")}\`;
export const shipmentIndex = (id: string): number | null => {
    const m = /^SH-?(\\d{1,7})$/i.exec(id.trim());
    return m ? Number(m[1]) : null;
};

const DURATION_DAYS: Record<ShipmentMode, readonly [number, number]> = {
    road: [1, 4],
    rail: [3, 8],
    sea: [12, 26],
    air: [1, 2],
};

export const startOfToday = (): number => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
};

const etaOf = (today: number, plannedDay: number, delayMin: number) =>
    new Date(today + plannedDay * DAY_MS + delayMin * 60_000);

/** The shipment at \`index\` as planned, before any live change. */
export function shipmentAt(index: number, today = startOfToday()): Shipment {
    const h = (salt: number) => hash01(SEED, index, salt);
    const inbound = h(1) < 0.3;
    const warehouse = WAREHOUSES[Math.floor(h(2) * WAREHOUSES.length)];
    const productId = Math.floor(h(3) * PRODUCT_COUNT);
    const p = product(productId);
    let partnerId: number;
    let partner: string;
    let country: string;
    if (inbound) {
        partnerId = p.supplierId;
        const s = supplier(partnerId % SUPPLIER_COUNT);
        partner = s.name;
        country = s.country;
    } else {
        partnerId = Math.floor(h(4) * CUSTOMER_COUNT);
        const c = customer(partnerId);
        partner = c.company ?? c.name;
        country = c.country;
    }
    const mode: ShipmentMode =
        country === warehouse.country ? "road" : MODES[Math.floor(h(5) * MODES.length)];
    const [lo, hi] = DURATION_DAYS[mode];
    const duration = lo + h(6) * (hi - lo);
    const departDay = Math.round((-duration - 2 + h(7) * (duration + 12)) * 4) / 4;
    const plannedDay = departDay + duration;
    const units = (inbound ? 50 : 1) * (1 + Math.floor(h(8) * (inbound ? 40 : 24)));
    const coldChain = h(9) < 0.12;
    const progress = departDay > 0 ? 0 : Math.min(100, Math.round((-departDay / duration) * 100));
    const delayMin =
        progress > 0 && progress < 100 && h(10) < 0.08 ? 60 + Math.floor(h(11) * 600) : 0;
    const status: ShipmentStatus =
        progress >= 100
            ? "delivered"
            : departDay > 1
              ? "planned"
              : departDay > 0
                ? "loading"
                : delayMin > 0
                  ? "delayed"
                  : progress > 55 && progress < 75 && country !== warehouse.country
                    ? "customs"
                    : "transit";
    const tempC = coldChain ? Math.round((2 + h(12) * 4) * 10) / 10 : null;
    return {
        id: shipmentId(index),
        index,
        inbound,
        warehouseId: warehouse.id,
        warehouse: warehouse.name,
        region: warehouse.region,
        partnerId,
        partner,
        country,
        carrier: CARRIERS[Math.floor(h(13) * CARRIERS.length)],
        mode,
        productId,
        sku: p.sku,
        units,
        weightKg: Math.round(units * p.weightKg),
        coldChain,
        status,
        progress,
        departDay,
        plannedDay,
        delayMin,
        eta: etaOf(today, plannedDay, delayMin),
        tempC,
        temps: tempC === null ? null : Array.from({ length: TEMP_HISTORY }, () => tempC),
        scan: Math.min(CHECKPOINT_COUNT - 1, Math.floor(progress / (100 / CHECKPOINT_COUNT))),
        changed: 0,
    };
}

export type FeedEvent =
    | { readonly kind: "status"; readonly shipment: Shipment; readonly from: ShipmentStatus }
    | { readonly kind: "temp"; readonly shipment: Shipment };

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * One live change to \`s\`: progress, a scan, a delay, customs or a cold-chain reading. Returns the
 * new object, or the same one when nothing changed, and reports status changes to \`events\`.
 */
export function stepShipment(
    s: Shipment,
    random: () => number,
    today: number,
    events: FeedEvent[],
): Shipment {
    if (s.status === "delivered") return s;
    let status: ShipmentStatus = s.status;
    let { progress, delayMin, tempC, temps, scan, plannedDay } = s;
    let changed = 0;
    const r = random();
    // Shipments that wait (planned, loading, customs) get a new arrival estimate instead.
    const reestimate = () => {
        plannedDay = Math.round((plannedDay + (random() - 0.5) * 0.08) * 1000) / 1000;
    };
    if (status === "planned") {
        if (r < 0.3) status = "loading";
        else reestimate();
    } else if (status === "loading") {
        if (r < 0.25) status = "transit";
        else reestimate();
    } else if (status === "customs") {
        if (r < 0.2) status = "transit";
        else if (r < 0.24) delayMin += 30;
        else reestimate();
    } else if (r < 0.006) {
        delayMin += 60 + Math.floor(random() * 300);
        status = "delayed";
    } else if (status === "delayed" && r < 0.3) {
        delayMin = Math.max(0, delayMin - 60);
        if (delayMin === 0) status = "transit";
    } else {
        progress = Math.min(100, progress + 1 + Math.floor(random() * 4));
        if (progress >= 100) status = "delivered";
        else if (
            status === "transit" &&
            s.country !== WAREHOUSES[s.warehouseId].country &&
            progress >= 60 &&
            s.progress < 60 &&
            s.mode !== "road"
        )
            status = "customs";
    }
    if (tempC !== null && temps !== null && random() < 0.5) {
        // Readings pull back toward 4 °C; a rare spike is a door left open.
        const spike = random() < 0.02 ? 2 + random() * 5 : 0;
        const drift = (4 - tempC) * 0.15 + (random() - 0.5) * 0.6 + spike;
        tempC = round1(Math.min(14, Math.max(-1, tempC + drift)));
        temps = [...temps.slice(1), tempC];
        changed |= CHANGED_TEMP;
    }
    const nextScan = Math.min(
        CHECKPOINT_COUNT - 1,
        Math.floor(progress / (100 / CHECKPOINT_COUNT)),
    );
    if (nextScan !== scan) {
        scan = nextScan;
        changed |= CHANGED_SCAN;
    }
    if (progress !== s.progress) changed |= CHANGED_PROGRESS;
    if (delayMin !== s.delayMin || plannedDay !== s.plannedDay) changed |= CHANGED_ETA;
    if (status !== s.status) changed |= CHANGED_STATUS;
    if (changed === 0) return s;
    const next: Shipment = {
        ...s,
        status,
        progress,
        delayMin,
        plannedDay,
        eta: changed & CHANGED_ETA ? etaOf(today, plannedDay, delayMin) : s.eta,
        tempC,
        temps,
        scan,
        changed,
    };
    if (changed & CHANGED_STATUS) events.push({ kind: "status", shipment: next, from: s.status });
    if (
        changed & CHANGED_TEMP &&
        tempC !== null &&
        tempC > COLD_MAX_C &&
        (s.tempC ?? 0) <= COLD_MAX_C
    )
        events.push({ kind: "temp", shipment: next });
    return next;
}

export const COLD_LIMIT_C = COLD_MAX_C;

/** A fresh shipment for a freed slot: it departs in the next days. */
export function plannedShipment(index: number, today: number): Shipment {
    const base = shipmentAt(index, today);
    const duration = base.plannedDay - base.departDay;
    const departDay = 0.5 + Math.round(hash01(SEED, index, 20) * 12) / 4;
    return {
        ...base,
        status: "planned",
        progress: 0,
        departDay,
        plannedDay: departDay + duration,
        delayMin: 0,
        eta: etaOf(today, departDay + duration, 0),
        scan: 0,
    };
}

export const isActive = (s: Shipment): boolean => s.status !== "delivered";
export const isLate = (s: Shipment): boolean => s.delayMin > 0;
`;export{e as default};