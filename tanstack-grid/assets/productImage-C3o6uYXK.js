var e=`import { memo, useEffect, useState, type JSX } from "react";
import type { Product, Shape } from "./catalogData";

/** Px of a picture by its shape; \`scale\` 1 is the list thumbnail. */
const SIZE: Record<Shape, [number, number]> = {
    portrait: [72, 108],
    landscape: [96, 64],
    square: [80, 80],
};

export type ImageSize = "thumb" | "square" | "large";

const dims = (shape: Shape, size: ImageSize): [number, number] => {
    if (size === "square") return [40, 40];
    const [w, h] = SIZE[shape];
    return size === "large" ? [w * 3, h * 3] : [w, h];
};

/** The picture's own SVG: its color, a product shape and a shelf line, as a photo stand-in. */
const pictureUrl = (p: Product, w: number, h: number): string => {
    const r = Math.min(w, h) * 0.28;
    const svg =
        \`<svg xmlns="http://www.w3.org/2000/svg" width="\${w}" height="\${h}" viewBox="0 0 \${w} \${h}">\` +
        \`<rect width="\${w}" height="\${h}" fill="hsl(\${p.hue} 40% 84%)"/>\` +
        \`<circle cx="\${w / 2}" cy="\${h * 0.44}" r="\${r}" fill="hsl(\${p.hue} 55% 46%)"/>\` +
        \`<rect x="\${w * 0.18}" y="\${h * 0.8}" width="\${w * 0.64}" height="\${Math.max(2, h * 0.06)}" rx="2" fill="hsl(\${p.hue} 35% 32%)"/>\` +
        \`</svg>\`;
    return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
};

// Loaded pictures by product and size, as the browser's image cache would keep them.
const loaded = new Map<string, string>();

/** A picture download: 100 to 900 ms, the same for a product every time. */
const download = (p: Product, size: ImageSize, signal: AbortSignal): Promise<string> =>
    new Promise((resolve, reject) => {
        const [w, h] = dims(p.shape, size);
        const ms = size === "large" ? 300 : 100 + ((p.id * 7919) % 800);
        const timer = setTimeout(() => resolve(pictureUrl(p, w, h)), ms);
        signal.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(signal.reason);
        });
    });

/**
 * A product picture that downloads when it mounts, so only rows on screen load theirs. A grey
 * box 48 px tall holds its place until then; a portrait picture makes its row taller on arrival.
 */
export const ProductImage = memo(function ProductImage({
    product,
    size,
}: {
    product: Product;
    size: ImageSize;
}): JSX.Element {
    const key = \`\${product.id}:\${size}\`;
    const [src, setSrc] = useState(() => loaded.get(key));
    useEffect(() => {
        if (src) return;
        const abort = new AbortController();
        download(product, size, abort.signal).then(
            (url) => {
                loaded.set(key, url);
                setSrc(url);
            },
            () => {},
        );
        return () => abort.abort();
    }, [key, product, size, src]);
    const [w, h] = dims(product.shape, size);
    if (!src)
        return (
            <span
                className="pc-picture pc-picture-loading"
                style={{ width: w, height: size === "thumb" ? 48 : h }}
                aria-hidden
            />
        );
    return (
        <img
            className="pc-picture"
            src={src}
            width={w}
            height={h}
            alt={product.name}
            data-loaded=""
        />
    );
});
`;export{e as default};