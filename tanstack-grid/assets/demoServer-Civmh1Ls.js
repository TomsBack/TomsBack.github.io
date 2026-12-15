var e=`import type { OfflineChange, OfflineSyncResult } from "../../../index";
import type { Person } from "../../playground/peopleData";

type Values = Record<string, unknown>;

/**
 * A server in the page for the offline demo: it keeps only the cells changed on it, answers
 * after 300 ms, and refuses a change to a cell someone else changed meanwhile.
 */
export const createDemoServer = () => {
    const cells = new Map<string, Values>();
    const listeners = new Set<() => void>();
    // The switch outlives a reload, so a queue saved while offline stays queued.
    const OFFLINE_KEY = "tg-demo-offline";
    const state = { online: globalThis.sessionStorage?.getItem(OFFLINE_KEY) !== "1", saves: 0 };
    const emit = () => {
        for (const cb of listeners) cb();
    };
    const wait = (ms: number, signal: AbortSignal) =>
        new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, ms);
            signal.addEventListener("abort", () => {
                clearTimeout(timer);
                reject(signal.reason);
            });
        });

    return {
        state,
        subscribe(cb: () => void) {
            listeners.add(cb);
            return () => void listeners.delete(cb);
        },
        setOnline(online: boolean) {
            state.online = online;
            if (online) sessionStorage.removeItem(OFFLINE_KEY);
            else sessionStorage.setItem(OFFLINE_KEY, "1");
            emit();
        },
        /** Someone else saves \`values\` in row \`rowId\`. */
        editOnServer(rowId: string, values: Values) {
            cells.set(rowId, { ...cells.get(rowId), ...values });
            emit();
        },
        async sync(
            changes: OfflineChange<Person>[],
            { signal }: { signal: AbortSignal },
        ): Promise<OfflineSyncResult<Person>> {
            await wait(300, signal);
            if (!state.online) throw new Error("No connection");
            const rejected: OfflineSyncResult<Person>["rejected"] = [];
            for (const change of changes) {
                const theirs = cells.get(change.rowId);
                const previous = (change.previous ?? {}) as Values;
                const values = (change.values ?? {}) as Values;
                const clash =
                    theirs &&
                    Object.keys(values).some((f) => f in theirs && theirs[f] !== previous[f]);
                if (clash) {
                    rejected.push({
                        id: change.id,
                        row: { ...previous, ...theirs } as unknown as Person,
                    });
                    continue;
                }
                if (change.type === "update") cells.set(change.rowId, { ...theirs, ...values });
                state.saves++;
            }
            emit();
            return { rejected };
        },
    };
};
`;export{e as default};