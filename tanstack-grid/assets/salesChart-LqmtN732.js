var e=`import { Box, Typography, useTheme } from "@mui/material";
import { useRef, useState, type JSX, type PointerEvent } from "react";

import { monthLabel } from "./salesData";

export type MonthRange = readonly [from: number, to: number];

const WIDTH = 720;
const HEIGHT = 230;

const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
});

/** Monthly sales as bars; a drag across bars brushes a month range, a click one month. */
export function SalesChart({
    totals,
    brush,
    onBrush,
}: {
    totals: readonly number[];
    brush: MonthRange | null;
    onBrush: (range: MonthRange) => void;
}): JSX.Element {
    const theme = useTheme();
    const svgRef = useRef<SVGSVGElement>(null);
    const [drag, setDrag] = useState<MonthRange | null>(null);
    const max = Math.max(1, ...totals);
    const step = WIDTH / totals.length;
    const shown = drag ?? brush;

    const monthAt = (event: PointerEvent) => {
        const box = svgRef.current!.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width) * WIDTH;
        return Math.max(0, Math.min(totals.length - 1, Math.floor(x / step)));
    };
    const down = (event: PointerEvent<SVGSVGElement>) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const m = monthAt(event);
        setDrag([m, m]);
    };
    const move = (event: PointerEvent<SVGSVGElement>) => {
        if (!drag) return;
        const m = monthAt(event);
        if (m !== drag[1]) setDrag([drag[0], m]);
    };
    const up = () => {
        if (!drag) return;
        onBrush([Math.min(drag[0], drag[1]), Math.max(drag[0], drag[1])]);
        setDrag(null);
    };
    const inShown = (m: number) =>
        !shown || (m >= Math.min(shown[0], shown[1]) && m <= Math.max(shown[0], shown[1]));

    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
                Monthly sales
            </Typography>
            <svg
                ref={svgRef}
                viewBox={\`0 0 \${WIDTH} \${HEIGHT}\`}
                width="100%"
                height={HEIGHT}
                preserveAspectRatio="none"
                role="img"
                aria-label="Monthly sales"
                style={{ display: "block", touchAction: "none", cursor: "crosshair" }}
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => setDrag(null)}
            >
                {totals.map((total, m) => {
                    const h = (total / max) * (HEIGHT - 8);
                    return (
                        <rect
                            key={m}
                            data-month={m}
                            x={m * step + 2}
                            y={HEIGHT - h}
                            width={step - 4}
                            height={h}
                            rx={2}
                            fill={
                                inShown(m)
                                    ? theme.palette.primary.main
                                    : theme.palette.action.disabled
                            }
                        >
                            <title>{\`\${monthLabel(m)}: \${usd.format(total)}\`}</title>
                        </rect>
                    );
                })}
            </svg>
            <Box
                aria-hidden
                sx={{
                    display: "grid",
                    gridTemplateColumns: \`repeat(\${totals.length / 3}, 1fr)\`,
                    color: "text.secondary",
                    typography: "caption",
                }}
            >
                {totals.map((_, m) => (m % 3 === 0 ? <span key={m}>{monthLabel(m)}</span> : null))}
            </Box>
        </Box>
    );
}
`;export{e as default};