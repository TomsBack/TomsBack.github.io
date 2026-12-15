var e=`import type { GridApi, GridRowUpdate } from "../../../../../index";
import { PRODUCT_COUNT, WAREHOUSES } from "../../data/entities";
import { isStocked, stockLine, stockLineId, withStock, type StockLine } from "../../data/stock";

/** Lines built per task while loading, so no task runs long. */
const SLICE = 1_500;
const WORKERS = Math.min(4, Math.max(1, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1));

export type ReorderStatus = "idle" | "loading" | "ready";

const yieldTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Every product and warehouse pair under its reorder point. Workers find them; the lines build here
 * in slices. Later changes (received stock, orders, edited quantities) reach attached grids as
 * \`updateRows\`.
 */
export class ReorderBook {
    private status: ReorderStatus = "idle";
    private progress = 0;
    private loadMs = 0;
    private readonly lines = new Map<string, StockLine>();
    /** Pairs whose stock changed since the seed, shortage or not. */
    private readonly changed = new Map<string, StockLine>();
    private readonly apis = new Set<GridApi<StockLine>>();
    private readonly listeners = new Set<() => void>();
    private version = 0;

    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    /** Changes when loading moves on or ends; row changes go to attached grids instead. */
    readonly getVersion = (): number => this.version;

    get state(): { status: ReorderStatus; progress: number; loadMs: number; count: number } {
        return {
            status: this.status,
            progress: this.progress,
            loadMs: this.loadMs,
            count: this.lines.size,
        };
    }

    private emit() {
        this.version++;
        for (const listener of this.listeners) listener();
    }

    load(): void {
        if (this.status !== "idle") return;
        this.status = "loading";
        const started = performance.now();
        const per = Math.ceil(PRODUCT_COUNT / WORKERS);
        const parts = Array.from({ length: WORKERS }, (_, i) =>
            this.scan(i * per, Math.min(PRODUCT_COUNT, (i + 1) * per)),
        );
        void (async () => {
            const found = await Promise.all(parts);
            const total = found.reduce((n, f) => n + f.products.length, 0);
            let done = 0;
            for (const { products, warehouses } of found) {
                for (let i = 0; i < products.length; i++) {
                    const line = stockLine(products[i], warehouses[i]);
                    this.lines.set(line.id, line);
                    if (++done % SLICE === 0) {
                        this.progress = done / total;
                        this.emit();
                        await yieldTask();
                    }
                }
            }
            this.status = "ready";
            this.progress = 1;
            this.loadMs = Math.round(performance.now() - started);
            this.emit();
        })();
    }

    private scan(from: number, to: number) {
        return new Promise<{ products: Int32Array; warehouses: Uint8Array }>((resolve, reject) => {
            const worker = new Worker(new URL("./suggestWorker.ts", import.meta.url), {
                type: "module",
            });
            worker.onmessage = (event) => {
                worker.terminate();
                resolve(event.data);
            };
            worker.onerror = (event) => {
                worker.terminate();
                reject(new Error(event.message));
            };
            worker.postMessage({ from, to });
        });
    }

    snapshot(): StockLine[] {
        return [...this.lines.values()];
    }

    attach(api: GridApi<StockLine>): () => void {
        this.apis.add(api);
        return () => this.apis.delete(api);
    }

    /** The pair as it stands now: changed, a shortage, or as seeded. */
    line(productId: number, warehouseId: number): StockLine {
        const id = stockLineId(productId, warehouseId);
        return this.changed.get(id) ?? this.lines.get(id) ?? stockLine(productId, warehouseId);
    }

    /** The product in each warehouse that keeps it. */
    productLines(productId: number): StockLine[] {
        const kept = WAREHOUSES.filter((w) => isStocked(productId, w.id));
        return (kept.length > 0 ? kept : WAREHOUSES).map((w) => this.line(productId, w.id));
    }

    /** One supplier's lines under their reorder point. */
    supplierLines(supplierId: number): StockLine[] {
        return this.snapshot().filter((l) => l.supplierId === supplierId);
    }

    private put(lines: readonly StockLine[]) {
        const updates: GridRowUpdate<StockLine>[] = [];
        for (const line of lines) {
            this.changed.set(line.id, line);
            if (line.suggested > 0) {
                this.lines.set(line.id, line);
                updates.push(line);
            } else if (this.lines.delete(line.id)) {
                updates.push({ id: line.id, _action: "delete" });
            }
        }
        for (const api of this.apis) api.updateRows(updates);
        this.emit();
    }

    /** An inbound delivery landed: what was on order is on hand now, or the count the event gives. */
    receive(productId: number, warehouseId: number, onHand?: number): StockLine {
        const line = this.line(productId, warehouseId);
        const units = line.onOrder > 0 ? line.onOrder : line.packSize * 4;
        const next = withStock(line, onHand ?? line.onHand + units, 0);
        this.put([next]);
        return next;
    }

    /** Orders were created for these lines; their quantities are on order now. */
    ordered(lines: readonly StockLine[]): void {
        this.put(lines.map((l) => withStock(l, l.onHand, l.onOrder + l.suggested)));
    }

    /** The buyer changed how much to order; the line stays until it is ordered. */
    setQuantity(id: string, suggested: number): StockLine | null {
        const line = this.lines.get(id);
        if (!line) return null;
        const next = { ...line, suggested };
        this.lines.set(id, next);
        this.changed.set(id, next);
        for (const api of this.apis) api.updateRows([next]);
        return next;
    }
}
`;export{e as default};