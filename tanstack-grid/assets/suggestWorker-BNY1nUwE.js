var e=`import { findShortages } from "../../data/stock";

/** Checks products \`[from, to)\` in every warehouse; the answer moves its buffers, no copy. */
self.onmessage = (event: MessageEvent<{ from: number; to: number }>) => {
    const { products, warehouses } = findShortages(event.data.from, event.data.to);
    self.postMessage({ products, warehouses }, { transfer: [products.buffer, warehouses.buffer] });
};
`;export{e as default};