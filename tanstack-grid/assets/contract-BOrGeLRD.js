var e=`import type { ComponentType } from "react";

/** The id of a module folder under \`modules/\`. */
export type AtlasModuleId = string;

export type AtlasParamValue = string | number | boolean | readonly (string | number)[];

/** Opens a module, optionally focused on something inside it (\`{ customerId: 42 }\`). */
export interface AtlasLink {
    readonly module: AtlasModuleId;
    readonly params?: Readonly<Record<string, AtlasParamValue>>;
}

export interface AtlasNotice {
    readonly text: string;
    readonly tone?: "info" | "success" | "warning" | "error";
    readonly link?: AtlasLink;
    readonly action?: { readonly label: string; readonly run: () => void };
}

/** Text a module shows in the shell: one string, or one per workspace language. */
export type AtlasText = string | { readonly en: string; readonly cs: string };

export type AtlasEntity = "customer" | "product" | "order" | "warehouse" | "shipment" | "supplier";

/** Events modules send each other through the workspace. */
export type AtlasEvent =
    | { readonly type: "order-changed"; readonly orderIds: readonly string[] }
    | {
          readonly type: "stock-changed";
          readonly sku: string;
          readonly warehouseId: number;
          /** Units now on hand there, when the sender knows them. */
          readonly onHand?: number;
      }
    | { readonly type: "shipment-changed"; readonly shipmentIds: readonly string[] }
    | {
          readonly type: "selection";
          readonly module: AtlasModuleId;
          readonly entity: AtlasEntity;
          readonly ids: readonly (string | number)[];
      };

export interface AtlasWorkspace {
    open(link: AtlasLink): void;
    notify(notice: AtlasNotice): void;
    publish(event: AtlasEvent): void;
    subscribe<T extends AtlasEvent["type"]>(
        type: T,
        handler: (event: Extract<AtlasEvent, { type: T }>) => void,
    ): () => void;
    readonly language: "en" | "cs";
    readonly dark: boolean;
}

export interface AtlasModuleProps {
    readonly workspace: AtlasWorkspace;
    /** The params of the link that opened or last focused this module. */
    readonly params?: AtlasLink["params"];
    /**
     * State kept with the saved workspace (and in the URL for keys the module lists in
     * \`urlKeys\`). Read once on mount, then call \`onStateChange\` with the new value.
     */
    readonly state: Readonly<Record<string, unknown>>;
    readonly onStateChange: (next: Readonly<Record<string, unknown>>) => void;
}

export interface AtlasCommand {
    readonly id: string;
    readonly title: AtlasText;
    readonly keywords?: readonly string[];
    /** Shown in the palette and the keyboard map, such as "Alt+O". The shell binds it. */
    readonly shortcut?: string;
    readonly run: (workspace: AtlasWorkspace) => void;
}

export interface AtlasSearchHit {
    readonly title: string;
    readonly subtitle?: string;
    readonly link: AtlasLink;
}

/** What \`modules/<id>/module.ts\` exports as \`module\`. Keep it free of heavy imports. */
export interface AtlasModule {
    readonly id: AtlasModuleId;
    readonly title: AtlasText;
    readonly description: AtlasText;
    readonly icon: ComponentType<{ fontSize?: "small" | "medium" }>;
    /** Position in the navigator. */
    readonly order: number;
    readonly load: () => Promise<{ default: ComponentType<AtlasModuleProps> }>;
    readonly commands?: readonly AtlasCommand[];
    readonly search?: (query: string, signal: AbortSignal) => Promise<readonly AtlasSearchHit[]>;
    readonly urlKeys?: readonly string[];
}
`;export{e as default};