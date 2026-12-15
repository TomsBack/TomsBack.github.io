var e=`import { createContext, use } from "react";

import type { AtlasWorkspace } from "../../contract";
import type { Order, OrderLine } from "./data/orderModel";
import type { OrdersWords } from "./i18n";

/** What the detail panel, menus and dialogs share; the panel renders through a stable function. */
export interface OrdersContextValue {
    readonly words: OrdersWords;
    readonly workspace: AtlasWorkspace;
    /** Moves orders to a status, with undo; skips orders that cannot move there. */
    readonly setStatus: (orders: readonly Order[], status: Order["status"]) => void;
    readonly openPrint: (order: Order) => void;
    /** Opens the entry dialog, filled from an order's customer and lines. */
    readonly openEntry: (from?: { customerId: number; lines: readonly OrderLine[] }) => void;
    /** Shows only this customer's orders. */
    readonly focusCustomer: (customerId: number) => void;
    /** Refetches the rows on screen after a save made outside the grid. */
    readonly refresh: () => void;
}

export const OrdersContext = createContext<OrdersContextValue | null>(null);

export const useOrders = (): OrdersContextValue => {
    const value = use(OrdersContext);
    if (!value) throw new Error("useOrders outside the orders module");
    return value;
};
`;export{e as default};