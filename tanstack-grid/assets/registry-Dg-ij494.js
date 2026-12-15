var e=`import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import type { AtlasModule, AtlasModuleProps } from "../contract";

const found = import.meta.glob<{ module: AtlasModule }>("../modules/*/module.ts", { eager: true });

/** Every module folder's \`module\`, in navigator order. */
export const MODULES: readonly AtlasModule[] = Object.values(found)
    .map((m) => m.module)
    .sort((a, b) => a.order - b.order);

export const MODULES_BY_ID: ReadonlyMap<string, AtlasModule> = new Map(
    MODULES.map((m) => [m.id, m]),
);

type Loaded = { default: ComponentType<AtlasModuleProps> };
const loads = new Map<string, Promise<Loaded>>();
const components = new Map<string, LazyExoticComponent<ComponentType<AtlasModuleProps>>>();

const load = (id: string): Promise<Loaded> => {
    let promise = loads.get(id);
    if (!promise) {
        const module = MODULES_BY_ID.get(id);
        if (!module) return Promise.reject(new Error(\`No module \${id}\`));
        promise = module.load();
        // A failed load (offline, new deploy) is tried again on the next request.
        promise.catch(() => forgetModule(id));
        loads.set(id, promise);
    }
    return promise;
};

/** Starts loading a module's code before it opens, on hover or focus in the navigator. */
export const preloadModule = (id: string): void => void load(id).catch(() => {});

/** One lazy component per module, shared by all its views. */
export const moduleComponent = (
    id: string,
): LazyExoticComponent<ComponentType<AtlasModuleProps>> => {
    let component = components.get(id);
    if (!component) {
        component = lazy(() => load(id));
        components.set(id, component);
    }
    return component;
};

export const forgetModule = (id: string): void => {
    loads.delete(id);
    components.delete(id);
};
`;export{e as default};