var e=`// Versions of a sheet and the cell-by-cell difference between two of them. Rows are immutable:
// an edit replaces a row object, so a version is a copy of the rows array and unchanged rows
// compare by identity before any field is read.
import { eachSliced, yieldToPage, type SheetRow } from "./datasets";

export interface SheetVersion {
    readonly id: string;
    /** 0 is the sheet as it opened. */
    readonly index: number;
    readonly at: Date;
    readonly rows: readonly SheetRow[];
}

export interface ChangedRow {
    readonly before: SheetRow;
    readonly after: SheetRow;
    /** Fields whose value differs. */
    readonly fields: readonly string[];
}

export interface SheetDiff {
    readonly added: readonly SheetRow[];
    readonly removed: readonly SheetRow[];
    readonly changed: readonly ChangedRow[];
    /** Rows in both versions with no change. */
    readonly same: readonly SheetRow[];
    readonly changedCells: number;
}

/** Equal values, dates by time; NaN equals NaN. */
export const sameValue = (a: unknown, b: unknown): boolean => {
    if (a === b) return true;
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    return Number.isNaN(a) && Number.isNaN(b);
};

const SLICE_MS = 8;

/**
 * Compares \`from\` to \`to\` by row id over \`fields\`. Runs in slices that yield to the page;
 * resolves to null when \`signal\` aborts. Row order follows \`to\`, then removed rows.
 */
export async function diffVersions(
    from: readonly SheetRow[],
    to: readonly SheetRow[],
    fields: readonly string[],
    signal: AbortSignal,
): Promise<SheetDiff | null> {
    const before = new Map<string, SheetRow>();
    const added: SheetRow[] = [];
    const removed: SheetRow[] = [];
    const changed: ChangedRow[] = [];
    const same: SheetRow[] = [];
    let changedCells = 0;
    let i = 0;
    const sliced = async (count: number, step: (index: number) => void): Promise<boolean> => {
        i = 0;
        while (i < count) {
            const until = performance.now() + SLICE_MS;
            while (i < count && (i & 1023 || performance.now() < until)) step(i++);
            if (i < count) {
                await yieldToPage();
                if (signal.aborted) return false;
            }
        }
        return true;
    };
    if (!(await sliced(from.length, (k) => before.set(from[k].id, from[k])))) return null;
    const seen = new Set<string>();
    const compared = await sliced(to.length, (k) => {
        const row = to[k];
        const old = before.get(row.id);
        seen.add(row.id);
        if (!old) {
            added.push(row);
            return;
        }
        if (old === row) {
            same.push(row);
            return;
        }
        let diff: string[] | null = null;
        for (const f of fields) if (!sameValue(old[f], row[f])) (diff ??= []).push(f);
        if (diff) {
            changed.push({ before: old, after: row, fields: diff });
            changedCells += diff.length;
        } else same.push(row);
    });
    if (!compared) return null;
    if (!(await sliced(from.length, (k) => seen.has(from[k].id) || removed.push(from[k]))))
        return null;
    return { added, removed, changed, same, changedCells };
}

export type ChangeKind = "added" | "removed" | "before" | "after" | "same";

/** One row of the compare sheet: a row of either version with what happened to it. */
export type CompareRow = SheetRow & { readonly change: ChangeKind; readonly key: string };

export interface CompareRows {
    /** Before and After pairs, then added and removed rows. */
    readonly changes: CompareRow[];
    /** \`key|field\` of every changed cell. */
    readonly cells: ReadonlySet<string>;
}

/** The rows of a diff for the grid, in slices; null when \`signal\` aborts. */
export async function compareRows(
    diff: SheetDiff,
    signal: AbortSignal,
): Promise<CompareRows | null> {
    const changes: CompareRow[] = [];
    const cells = new Set<string>();
    const { changed, added, removed } = diff;
    const done = await eachSliced(
        changed.length + added.length + removed.length,
        (i) => {
            if (i < changed.length) {
                const { before, after, fields } = changed[i];
                const b: CompareRow = { ...before, change: "before", key: \`\${before.id}~before\` };
                const a: CompareRow = { ...after, change: "after", key: \`\${after.id}~after\` };
                changes.push(b, a);
                for (const f of fields) cells.add(\`\${b.key}|\${f}\`).add(\`\${a.key}|\${f}\`);
            } else if (i < changed.length + added.length) {
                const r = added[i - changed.length];
                changes.push({ ...r, change: "added", key: \`\${r.id}~added\` });
            } else {
                const r = removed[i - changed.length - added.length];
                changes.push({ ...r, change: "removed", key: \`\${r.id}~removed\` });
            }
        },
        signal,
    );
    return done ? { changes, cells } : null;
}

/** The unchanged rows, for All rows; built on first use, in slices. */
export async function sameRows(
    same: readonly SheetRow[],
    signal: AbortSignal,
): Promise<CompareRow[] | null> {
    const rows = new Array<CompareRow>(same.length);
    const done = await eachSliced(
        same.length,
        (i) => (rows[i] = { ...same[i], change: "same", key: \`\${same[i].id}~same\` }),
        signal,
    );
    return done ? rows : null;
}

/**
 * A believable supplier update: about 3% of prices move, \`added\` new rows copy a neighbor
 * with a new id, and every 997th row goes. Returns new rows; the input stays as it was.
 */
export async function sampleChanges(
    rows: readonly SheetRow[],
    fields: readonly string[],
    seed: number,
    signal: AbortSignal,
): Promise<{ rows: SheetRow[]; touched: number } | null> {
    let touched = 0;
    const numeric = fields.filter((f) => typeof rows[0]?.[f] === "number");
    const next: SheetRow[] = [];
    let rnd = seed * 2654435761;
    const random = () => {
        rnd = (rnd ^ (rnd << 13)) >>> 0;
        rnd = (rnd ^ (rnd >>> 17)) >>> 0;
        rnd = (rnd ^ (rnd << 5)) >>> 0;
        return rnd / 4294967296;
    };
    const done = await eachSliced(
        rows.length,
        (index) => {
            const row = rows[index];
            if (index % 997 === 996) {
                touched++;
                return;
            }
            if (numeric.length && random() < 0.03) {
                const f = numeric[Math.floor(random() * numeric.length)];
                const value = Number(row[f]);
                const moved = Math.round(value * (0.9 + random() * 0.25) * 100) / 100;
                if (moved !== value) touched++;
                next.push(moved === value ? row : { ...row, [f]: moved });
            } else next.push(row);
        },
        signal,
    );
    if (!done) return null;
    const extra = Math.max(1, Math.round(rows.length / 2000));
    for (let k = 0; k < extra && rows.length; k++, touched++) {
        const base = rows[Math.floor(random() * rows.length)];
        next.push({
            ...base,
            id: \`\${base.id}-N\${k + 1}\`,
            ...(base.sku ? { sku: \`\${base.sku}-N\${k + 1}\` } : {}),
        });
    }
    return { rows: next, touched };
}
`;export{e as default};