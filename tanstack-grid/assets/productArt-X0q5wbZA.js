var e=`// Product pictures drawn from the product's id: a glyph per subcategory on a tile in its
// category's hue. No image files, the same picture in every module, light and dark.
import { useTheme } from "@mui/material/styles";
import { memo, type JSX } from "react";

import { hash01 } from "../../data/entities";

const GLYPHS: Record<string, string> = {
    Tents: "M10 50 L32 14 L54 50 Z M32 14 L32 50 M26 50 L32 38 L38 50",
    Backpacks: "M20 22 Q20 14 32 14 Q44 14 44 22 V50 H20 Z M24 30 H40 V40 H24 Z M26 14 V10 H38 V14",
    Lamps: "M24 18 H40 M26 18 V46 H38 V18 M22 46 H42 M28 12 H36 L38 18 H26 Z M32 26 V38",
    Stoves: "M14 42 H50 M20 42 V50 M44 42 V50 M18 26 H46 V36 H18 Z M24 20 Q28 14 32 20 Q36 26 40 20",
    Kitchen: "M10 34 H40 A10 10 0 0 1 30 44 H20 A10 10 0 0 1 10 34 Z M40 34 H56",
    Lighting: "M32 10 A14 14 0 0 1 40 36 V42 H24 V36 A14 14 0 0 1 32 10 Z M26 48 H38 M28 54 H36",
    Storage: "M12 22 L32 12 L52 22 V46 L32 56 L12 46 Z M12 22 L32 32 L52 22 M32 32 V56",
    Textiles: "M12 20 H52 V30 H12 Z M14 30 H50 V40 H14 Z M12 40 H52 V50 H12 Z",
    Chairs: "M22 10 H42 V32 H22 Z M18 32 H46 M32 32 V46 M20 54 L32 46 L44 54",
    Desks: "M8 26 H56 M12 26 V52 M52 26 V52 M36 26 V42 H52",
    Paper: "M18 10 H40 L48 18 V54 H18 Z M40 10 V18 H48 M24 28 H42 M24 36 H42 M24 44 H36",
    Writing: "M14 50 L18 38 L44 12 L52 20 L26 46 Z M40 16 L48 24 M14 50 L26 46",
    Audio: "M14 40 V32 A18 18 0 0 1 50 32 V40 M10 40 H20 V52 H10 Z M44 40 H54 V52 H44 Z",
    Cables: "M24 10 V20 M40 10 V20 M18 20 H46 V30 A14 14 0 0 1 18 30 Z M32 44 V56",
    Chargers: "M36 8 L18 36 H32 L28 56 L46 26 H32 Z",
    Keyboards:
        "M8 20 H56 V46 H8 Z M14 28 H18 M24 28 H28 M34 28 H38 M44 28 H48 M14 36 H18 M24 36 H40 M46 36 H50",
    Tools: "M32 8 V36 M24 36 H40 V44 A8 8 0 0 1 24 44 Z M26 8 H38",
    Seeds: "M14 50 Q14 14 50 14 Q50 50 14 50 Z M14 50 L38 26",
    Planters:
        "M18 36 H46 L42 54 H22 Z M32 36 V22 M32 26 Q22 24 20 14 Q30 14 32 22 M32 24 Q42 22 44 12 Q34 12 32 20",
    Hoses: "M16 32 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0 M24 32 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M48 32 H58",
};

const HUE: Record<string, number> = { Outdoor: 145, Home: 24, Office: 212, Tech: 268, Garden: 88 };

export interface ProductArtProps {
    readonly productId: number;
    readonly category: string;
    readonly subcategory: string;
    /** Px; the picture is square. */
    readonly size: number;
    /** The name a screen reader hears; unset hides the picture from them. */
    readonly label?: string;
}

/** A square product picture; the same id always draws the same picture. */
export const ProductArt = memo(function ProductArt({
    productId,
    category,
    subcategory,
    size,
    label,
}: ProductArtProps): JSX.Element {
    const { palette } = useTheme();
    const dark = palette.mode === "dark";
    const hue = (HUE[category] ?? 200) + Math.round((hash01(81, productId) - 0.5) * 36);
    const sat = 45 + Math.round(hash01(82, productId) * 25);
    const tile = dark ? \`hsl(\${hue} \${sat}% 24%)\` : \`hsl(\${hue} \${sat}% 90%)\`;
    const glow = dark ? \`hsl(\${hue} \${sat}% 32%)\` : \`hsl(\${hue} \${sat}% 96%)\`;
    const ink = dark ? \`hsl(\${hue} \${sat + 15}% 78%)\` : \`hsl(\${hue} \${sat + 10}% 32%)\`;
    const accent = \`hsl(\${(hue + 160) % 360} 70% \${dark ? 62 : 48}%)\`;
    const tilt = Math.round((hash01(83, productId) - 0.5) * 16);
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            role={label ? "img" : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
            style={{ display: "block", flex: "none", borderRadius: size / 8 }}
        >
            <rect width="64" height="64" rx="10" fill={tile} />
            <circle cx={20 + hash01(84, productId) * 24} cy="18" r="22" fill={glow} />
            <g transform={\`rotate(\${tilt} 32 32)\`}>
                <path
                    d={GLYPHS[subcategory] ?? GLYPHS.Storage}
                    fill="none"
                    stroke={ink}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </g>
            <circle cx="53" cy="53" r="6" fill={accent} />
            <text
                x="53"
                y="55.5"
                textAnchor="middle"
                fontSize="7"
                fontWeight="700"
                fill={dark ? palette.common.black : palette.common.white}
            >
                {1 + (productId % 9)}
            </text>
        </svg>
    );
});
`;export{e as default};