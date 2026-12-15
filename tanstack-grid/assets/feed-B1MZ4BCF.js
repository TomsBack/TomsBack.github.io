var e=`// The live shipment stream: steps random shipments at \`rate\` a second, sends each frame's changes
// to every attached grid through \`updateRows\`, raises alerts and publishes workspace events.
import type { GridApi, GridCellCoordinates, GridRowUpdate } from "../../../../../index";
import type { AtlasWorkspace } from "../../contract";
import { seededRandom } from "../../../../data/d3-random";
import {
    CHANGED_ETA,
    CHANGED_PROGRESS,
    CHANGED_SCAN,
    CHANGED_STATUS,
    CHANGED_TEMP,
    COLD_LIMIT_C,
    plannedShipment,
    SHIPMENT_COUNT,
    shipmentAt,
    startOfToday,
    stepShipment,
    type FeedEvent,
    type Shipment,
} from "./shipments";

export type AlertSeverity = "critical" | "warning";
export type AlertKind = "delay" | "temp";

export interface OpsAlert {
    readonly id: string;
    readonly at: Date;
    readonly severity: AlertSeverity;
    readonly kind: AlertKind;
    readonly shipmentId: string;
    readonly warehouse: string;
    /** Minutes late for a delay, degrees for a temperature. */
    readonly value: number;
}

export interface FeedStats {
    readonly inTransit: number;
    readonly delayed: number;
    readonly delivered: number;
    readonly coldOver: number;
    readonly perSecond: number;
    readonly updates: number;
    readonly alerts: number;
}

const MAX_ALERTS = 400;
const NOTIFY_EVERY_MS = 250;
const PUBLISH_EVERY_MS = 1000;
const MAX_PUBLISHED_IDS = 500;
const PLAN_EVERY_MS = 3000;

const FLASH = { duration: 900 };
const FLASHED_FIELDS: readonly (readonly [number, readonly string[]])[] = [
    [CHANGED_STATUS, ["status"]],
    [CHANGED_PROGRESS, ["progress"]],
    [CHANGED_ETA, ["eta", "delayMin"]],
    [CHANGED_TEMP, ["tempC", "temps"]],
    [CHANGED_SCAN, ["scan"]],
];

const flashOf = (s: Shipment, out: GridCellCoordinates[]) => {
    for (const [bit, fields] of FLASHED_FIELDS)
        if (s.changed & bit) for (const field of fields) out.push({ id: s.id, field });
};

export class ShipmentFeed {
    readonly rows: Shipment[];
    private readonly slotOf = new Map<string, number>();
    /** Slots of shipments not yet delivered: the feed steps only these. */
    private readonly active: number[] = [];
    private readonly minActive: number;
    private readonly apis = new Set<GridApi<Shipment>>();
    private readonly listeners = new Set<() => void>();
    private readonly alertListeners = new Set<(alert: OpsAlert) => void>();
    private readonly random = seededRandom(7);
    private readonly today = startOfToday();
    private nextIndex = SHIPMENT_COUNT;
    private frame = 0;
    private last = 0;
    private due = 0;
    private flash = true;
    private updates = 0;
    private perSecond = 0;
    private rateFrom = 0;
    private rateUpdates = 0;
    private lastNotify = 0;
    private lastPublish = 0;
    private changedIds = new Set<string>();
    private alertSeq = 0;
    private workspace: AtlasWorkspace | null = null;
    private rate = 200;
    private plan: readonly Shipment[];
    private lastPlan = 0;
    alerts: OpsAlert[] = [];
    stats: FeedStats;

    constructor(count = SHIPMENT_COUNT) {
        this.rows = new Array<Shipment>(count);
        for (let i = 0; i < count; i++) {
            this.rows[i] = shipmentAt(i, this.today);
            this.slotOf.set(this.rows[i].id, i);
        }
        this.plan = this.rows.slice();
        for (let i = 0; i < count; i++)
            if (this.rows[i].status !== "delivered") this.active.push(i);
        this.minActive = Math.floor(this.active.length * 0.8);
        this.stats = this.count();
    }

    setRate(perSecond: number): void {
        this.rate = perSecond;
    }

    /** The shipments as of the last few seconds: planning views follow this slower copy. */
    getPlan = (): readonly Shipment[] => this.plan;

    get running(): boolean {
        return this.frame !== 0;
    }

    /** The shipments now, as a new array a grid takes as \`data\`. */
    snapshot(): Shipment[] {
        return this.rows.slice();
    }

    find(id: string): Shipment | undefined {
        const slot = this.slotOf.get(id);
        return slot === undefined ? undefined : this.rows[slot];
    }

    connect(workspace: AtlasWorkspace): void {
        this.workspace = workspace;
    }

    /** A grid showing \`snapshot()\` gets every later change; returns the detach. */
    /** Whether attached grids flash the cells each update changed. */
    setFlash(on: boolean): void {
        this.flash = on;
    }

    attach(api: GridApi<Shipment>): () => void {
        this.apis.add(api);
        return () => this.apis.delete(api);
    }

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    onAlert(listener: (alert: OpsAlert) => void): () => void {
        this.alertListeners.add(listener);
        return () => this.alertListeners.delete(listener);
    }

    getStats = (): FeedStats => this.stats;

    start(): void {
        if (this.frame) return;
        this.last = this.rateFrom = performance.now();
        this.rateUpdates = this.updates;
        this.frame = requestAnimationFrame(this.onFrame);
        this.emit();
    }

    stop(): void {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.due = 0;
        this.stats = this.count();
        this.emit();
    }

    clearAlerts(): void {
        this.alerts = [];
        this.stats = this.count();
        this.emit();
    }

    private onFrame = (now: number) => {
        // A hidden tab stops frames; it resumes without a burst of stored-up updates.
        const elapsed = Math.min(250, now - this.last);
        this.last = now;
        this.due += (elapsed * this.rate) / 1000;
        const events: FeedEvent[] = [];
        const updates = new Map<string, GridRowUpdate<Shipment>>();
        const flashes: GridCellCoordinates[] = [];
        const rows = this.rows;
        const active = this.active;
        for (; this.due >= 1 && active.length > 0; this.due--) {
            const at = Math.floor(this.random() * active.length);
            const slot = active[at];
            const current = rows[slot];
            const next = stepShipment(current, this.random, this.today, events);
            if (next === current) continue;
            rows[slot] = next;
            updates.set(next.id, next);
            if (this.flash) flashOf(next, flashes);
            this.updates++;
            if (next.status === "delivered") {
                // Delivered rows stay where they are; only active ones get updates.
                active[at] = active[active.length - 1];
                active.pop();
            }
        }
        // New bookings keep the board busy; they join at the end, so no row moves.
        if (active.length < this.minActive) this.book(updates);
        if (updates.size > 0) {
            const batch = [...updates.values()];
            for (const api of this.apis) {
                api.updateRows(batch);
                if (flashes.length > 0) api.flashCells(flashes, FLASH);
            }
        }
        for (const event of events) this.handle(event, now);
        if (now - this.rateFrom >= 1000) {
            this.perSecond = Math.round(
                ((this.updates - this.rateUpdates) * 1000) / (now - this.rateFrom),
            );
            this.rateFrom = now;
            this.rateUpdates = this.updates;
        }
        if (now - this.lastNotify >= NOTIFY_EVERY_MS) {
            this.lastNotify = now;
            if (now - this.lastPlan >= PLAN_EVERY_MS) {
                this.lastPlan = now;
                this.plan = this.rows.slice();
            }
            this.stats = this.count();
            this.emit();
        }
        if (now - this.lastPublish >= PUBLISH_EVERY_MS && this.changedIds.size > 0) {
            this.lastPublish = now;
            const ids = [...this.changedIds].slice(0, MAX_PUBLISHED_IDS);
            this.changedIds.clear();
            this.workspace?.publish({ type: "shipment-changed", shipmentIds: ids });
        }
        this.frame = requestAnimationFrame(this.onFrame);
    };

    private book(updates: Map<string, GridRowUpdate<Shipment>>) {
        const next = plannedShipment(this.nextIndex++, this.today);
        const slot = this.rows.length;
        this.rows.push(next);
        this.slotOf.set(next.id, slot);
        this.active.push(slot);
        updates.set(next.id, next);
    }

    private handle(event: FeedEvent, now: number) {
        const s = event.shipment;
        if (event.kind === "temp") {
            this.raise(s, "temp", "critical", s.tempC ?? COLD_LIMIT_C, now);
            return;
        }
        this.changedIds.add(s.id);
        if (s.status === "delayed" && event.from !== "delayed")
            this.raise(s, "delay", s.delayMin >= 240 ? "critical" : "warning", s.delayMin, now);
        if (s.status === "delivered" && s.inbound)
            this.workspace?.publish({
                type: "stock-changed",
                sku: s.sku,
                warehouseId: s.warehouseId,
            });
    }

    private raise(
        s: Shipment,
        kind: AlertKind,
        severity: AlertSeverity,
        value: number,
        _now: number,
    ) {
        const alert: OpsAlert = {
            id: \`A\${++this.alertSeq}\`,
            at: new Date(),
            severity,
            kind,
            shipmentId: s.id,
            warehouse: s.warehouse,
            value,
        };
        this.alerts = [alert, ...this.alerts.slice(0, MAX_ALERTS - 1)];
        for (const listener of this.alertListeners) listener(alert);
    }

    private emit() {
        for (const listener of this.listeners) listener();
    }

    private count(): FeedStats {
        let inTransit = 0;
        let delayed = 0;
        let delivered = 0;
        let coldOver = 0;
        for (const s of this.rows) {
            if (s.status === "delivered") delivered++;
            else if (s.status !== "planned") inTransit++;
            if (s.status === "delayed") delayed++;
            if (s.tempC !== null && s.tempC > COLD_LIMIT_C && s.status !== "delivered") coldOver++;
        }
        return {
            inTransit,
            delayed,
            delivered,
            coldOver,
            perSecond: this.frame ? this.perSecond : 0,
            updates: this.updates,
            alerts: this.alerts.length,
        };
    }
}
`;export{e as default};