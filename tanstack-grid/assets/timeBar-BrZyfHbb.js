var e=`import { Box, Button, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
    memo,
    useMemo,
    useRef,
    useState,
    type JSX,
    type PointerEvent,
    type ReactNode,
} from "react";

import { LEVELS, MINUTE } from "./logData";

/** Minutes \`[from, to)\`, as the bar selects them. */
export type MinuteRange = [number, number];

const HEIGHT = 64;
const clock = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
});
const dayClock = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
});

/** One path per level, bars stacked error at the bottom: four elements for any minute count. */
const stackedPaths = (histogram: Int32Array, minutes: number): { d: string[]; max: number } => {
    let max = 1;
    for (let m = 0; m < minutes; m++) {
        let sum = 0;
        for (let l = 0; l < LEVELS.length; l++) sum += histogram[m * LEVELS.length + l];
        if (sum > max) max = sum;
    }
    const parts: string[][] = LEVELS.map(() => []);
    for (let m = 0; m < minutes; m++) {
        let y = HEIGHT;
        for (let l = 0; l < LEVELS.length; l++) {
            const h = (histogram[m * LEVELS.length + l] / max) * HEIGHT;
            if (h <= 0) continue;
            y -= h;
            parts[l].push(\`M\${m} \${y.toFixed(2)}h1v\${h.toFixed(2)}h-1z\`);
        }
    }
    return { d: parts.map((p) => p.join("")), max };
};

/**
 * Lines per minute, stacked by level, over every minute held. Dragging across it picks a range;
 * the range shows as a band with its times.
 */
export const TimeBar = memo(function TimeBar({
    histogram,
    minutes,
    base,
    range,
    onRange,
    actions,
}: {
    histogram: Int32Array;
    minutes: number;
    /** Ms of minute 0. */
    base: number;
    range: MinuteRange | null;
    onRange: (range: MinuteRange | null) => void;
    /** Controls at the end of the header line. */
    actions?: ReactNode;
}): JSX.Element {
    const theme = useTheme();
    const colors = [
        theme.palette.error.main,
        theme.palette.warning.main,
        theme.palette.info.main,
        theme.palette.text.disabled,
    ];
    const { d } = useMemo(() => stackedPaths(histogram, minutes), [histogram, minutes]);
    const area = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<MinuteRange | null>(null);
    const anchor = useRef(0);

    const minuteAt = (clientX: number) => {
        const rect = area.current!.getBoundingClientRect();
        const x = Math.min(Math.max(clientX - rect.left, 0), rect.width);
        return Math.min(minutes - 1, Math.floor((x / rect.width) * minutes));
    };
    const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const m = minuteAt(e.clientX);
        anchor.current = m;
        setDrag([m, m + 1]);
    };
    const onPointerMove = (e: PointerEvent) => {
        if (!drag) return;
        const m = minuteAt(e.clientX);
        const a = anchor.current;
        setDrag(m >= a ? [a, m + 1] : [m, a + 1]);
    };
    const onPointerUp = () => {
        if (drag) onRange(drag);
        setDrag(null);
    };

    const shown = drag ?? range;
    const ticks = useMemo(() => {
        const out: number[] = [];
        for (let m = 0; m <= minutes; m += 180) out.push(m);
        return out;
    }, [minutes]);
    const label = shown
        ? \`\${dayClock.format(base + shown[0] * MINUTE)} to \${clock.format(base + shown[1] * MINUTE)}\`
        : "All";

    return (
        <Box sx={{ mb: 1 }}>
            <Stack direction="row" sx={{ alignItems: "center", gap: 1, minHeight: 30 }}>
                <Typography variant="body2" color="text.secondary">
                    Time range
                </Typography>
                <Typography variant="body2" component="output" aria-label="Time range">
                    {label}
                </Typography>
                {range && (
                    <Button size="small" onClick={() => onRange(null)}>
                        Clear range
                    </Button>
                )}
                <Box sx={{ flex: 1 }} />
                {actions}
            </Stack>
            <Box
                ref={area}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a dragged range, no native control
                role="slider"
                tabIndex={0}
                aria-label="Lines per minute"
                aria-valuemin={0}
                aria-valuemax={minutes}
                aria-valuenow={shown ? shown[0] : 0}
                aria-valuetext={label}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onKeyDown={(e) => {
                    if (e.key === "Escape" && range) onRange(null);
                }}
                sx={{
                    position: "relative",
                    height: HEIGHT,
                    cursor: "crosshair",
                    touchAction: "none",
                    userSelect: "none",
                    borderBottom: 1,
                    borderColor: "divider",
                    "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
                }}
            >
                <svg
                    width="100%"
                    height={HEIGHT}
                    viewBox={\`0 0 \${minutes} \${HEIGHT}\`}
                    preserveAspectRatio="none"
                    aria-hidden
                    style={{ display: "block" }}
                >
                    {d.map((path, l) => (
                        <path key={LEVELS[l]} d={path} fill={colors[l]} />
                    ))}
                </svg>
                {shown && (
                    <Box
                        sx={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: \`\${(shown[0] / minutes) * 100}%\`,
                            width: \`\${((shown[1] - shown[0]) / minutes) * 100}%\`,
                            bgcolor: "primary.main",
                            opacity: 0.18,
                            borderLeft: 1,
                            borderRight: 1,
                            borderColor: "primary.main",
                            pointerEvents: "none",
                        }}
                    />
                )}
            </Box>
            <Box sx={{ position: "relative", height: 18 }} aria-hidden>
                {ticks.map((m) => (
                    <Typography
                        key={m}
                        variant="caption"
                        color="text.secondary"
                        sx={{
                            position: "absolute",
                            left: \`\${(m / minutes) * 100}%\`,
                            transform: m === 0 ? "none" : "translateX(-50%)",
                            whiteSpace: "nowrap",
                        }}
                    >
                        {clock.format(base + m * MINUTE)}
                    </Typography>
                ))}
            </Box>
        </Box>
    );
});
`;export{e as default};