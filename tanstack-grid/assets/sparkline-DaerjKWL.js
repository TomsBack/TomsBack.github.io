var e=`import { memo, useSyncExternalStore, type JSX } from "react";
import { RING, type LiveFeed } from "./liveFeed";
import type { Sensor } from "./sensorData";

const W = 52;
const H = 20;
const scratch = new Float32Array(RING);

/** Classes for a reading past the sensor type's warning or alarm level. */
export const levelClass = (s: Sensor, value: number): string =>
    value >= s.type.alarm ? "sd-alarm" : value >= s.type.warn ? "sd-warn" : "";

/**
 * A sensor's last 3.2 s as a line and its latest reading, for the summary row. Subscribes to the
 * feed itself, so new readings re-render only the sparklines in view, never the grid.
 */
export const SensorSparkline = memo(function SensorSparkline({
    feed,
    sensor,
    index,
}: {
    feed: LiveFeed;
    sensor: Sensor;
    index: number;
}): JSX.Element {
    useSyncExternalStore(feed.subscribe, feed.getVersion, feed.getVersion);
    const values = feed.history(index, scratch);
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of values) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
    }
    const range = hi - lo || 1;
    let d = "";
    for (let k = 0; k < RING; k++) {
        const x = (k / (RING - 1)) * W;
        const y = H - 1 - ((values[k] - lo) / range) * (H - 2);
        d += \`\${k ? "L" : "M"}\${x.toFixed(1)} \${y.toFixed(1)}\`;
    }
    const last = values[RING - 1];
    return (
        <span className={\`sd-spark \${levelClass(sensor, last)}\`}>
            <output className="sd-spark-value">{last.toFixed(sensor.type.decimals)}</output>
            <svg width={W} height={H} viewBox={\`0 0 \${W} \${H}\`} aria-hidden>
                <path d={d} fill="none" stroke="currentColor" strokeWidth="1.25" />
            </svg>
        </span>
    );
});
`;export{e as default};