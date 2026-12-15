var e=`import type { AtlasEvent } from "../contract";

type Handler = (event: AtlasEvent) => void;

/** The workspace's event bus: modules publish and subscribe by type, the shell taps every event. */
export const createEventBus = () => {
    const byType = new Map<AtlasEvent["type"], Set<Handler>>();
    const taps = new Set<Handler>();
    return {
        publish(event: AtlasEvent) {
            for (const handler of byType.get(event.type) ?? []) handler(event);
            for (const tap of taps) tap(event);
        },
        subscribe(type: AtlasEvent["type"], handler: Handler): () => void {
            let set = byType.get(type);
            if (!set) byType.set(type, (set = new Set()));
            set.add(handler);
            return () => void set.delete(handler);
        },
        tap(handler: Handler): () => void {
            taps.add(handler);
            return () => void taps.delete(handler);
        },
    };
};

export type AtlasEventBus = ReturnType<typeof createEventBus>;
`;export{e as default};