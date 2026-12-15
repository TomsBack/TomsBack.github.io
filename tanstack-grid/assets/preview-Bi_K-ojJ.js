var e=`import { Box, Stack, Typography } from "@mui/material";
import { useMemo, type JSX } from "react";

import { FileIcon } from "./fileIcons";
import { extensionOf, formatBytes, isFolder, typeLabel, type FileItem } from "./files";
import { seededRandom } from "../../data/d3-random";

const hashOf = (text: string): number => {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return hash >>> 0;
};

/** A landscape drawn from the file's id, so each photo looks different and stays the same. */
export function ImagePreview({ item }: { item: FileItem }): JSX.Element {
    if (item.url)
        return (
            <Box
                component="img"
                src={item.url}
                alt={\`Preview of \${item.name}\`}
                sx={{ width: "100%", display: "block", objectFit: "contain", maxHeight: 240 }}
            />
        );
    const random = seededRandom(hashOf(item.id));
    const hue = Math.floor(random() * 360);
    const sun = 20 + random() * 60;
    const ridge = Array.from({ length: 6 }, (_, i) => \`\${i * 40},\${50 + random() * 30}\`).join(" ");
    return (
        <svg viewBox="0 0 200 120" role="img" aria-label={\`Preview of \${item.name}\`} width="100%">
            <defs>
                <linearGradient id={\`sky-\${item.id}\`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={\`hsl(\${hue} 70% 70%)\`} />
                    <stop offset="1" stopColor={\`hsl(\${(hue + 40) % 360} 60% 88%)\`} />
                </linearGradient>
            </defs>
            <rect width="200" height="120" fill={\`url(#sky-\${item.id})\`} />
            <circle cx={sun * 2} cy="35" r="14" fill={\`hsl(\${(hue + 180) % 360} 80% 80%)\`} />
            <polygon points={\`0,120 \${ridge} 200,60 200,120\`} fill={\`hsl(\${hue} 35% 35%)\`} />
        </svg>
    );
}

const WORDS = ["grid", "rows", "columns", "filter", "sort", "export", "cells", "theme", "plan"];

/** The file's text, or lines made up from its id. */
const textOf = (item: FileItem): string[] => {
    if (item.text !== undefined) return item.text.split("\\n").slice(0, 200);
    const random = seededRandom(hashOf(item.id));
    const ext = extensionOf(item.name);
    return Array.from({ length: 14 }, (_, i) => {
        const words = Array.from(
            { length: 2 + Math.floor(random() * 5) },
            () => WORDS[Math.floor(random() * WORDS.length)],
        );
        if (ext === "json") return \`  "\${words[0]}": \${Math.floor(random() * 100)},\`;
        if (item.kind === "code")
            return \`\${i % 3 ? "  " : ""}const \${words[0]} = \${words.slice(1).join("_") || "0"};\`;
        return i === 0 && ext === "md" ? \`# \${words.join(" ")}\` : words.join(" ");
    });
};

/** What a drag of the file to the desktop carries. */
export const fileText = (item: FileItem): string => textOf(item).join("\\n");

/** Text and code with line numbers. */
function TextPreview({ item }: { item: FileItem }): JSX.Element {
    const lines = useMemo(() => textOf(item), [item]);
    return (
        <Box
            component="pre"
            aria-label={\`Preview of \${item.name}\`}
            sx={{
                m: 0,
                p: 1,
                fontSize: 12,
                lineHeight: 1.5,
                overflow: "auto",
                maxHeight: 240,
                bgcolor: "action.hover",
                borderRadius: 1,
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                columnGap: 1.5,
            }}
        >
            {lines.map((line, i) => (
                <Box key={i} component="span" sx={{ display: "contents" }}>
                    <Box component="span" sx={{ color: "text.disabled", textAlign: "right" }}>
                        {i + 1}
                    </Box>
                    <span>{line || " "}</span>
                </Box>
            ))}
        </Box>
    );
}

/** The first page of a PDF: a title and lines of text. */
function PdfPreview({ item }: { item: FileItem }): JSX.Element {
    if (item.url)
        return (
            <Box
                component="object"
                data={item.url}
                type="application/pdf"
                aria-label={\`Preview of \${item.name}\`}
                sx={{ width: "100%", height: 240, border: 0 }}
            />
        );
    const random = seededRandom(hashOf(item.id));
    const lines = Array.from({ length: 12 }, (_, i) => ({
        y: 46 + i * 9,
        w: 60 + random() * 50,
    }));
    return (
        <svg viewBox="0 0 160 180" role="img" aria-label={\`Preview of \${item.name}\`} width="100%">
            <rect x="20" y="8" width="120" height="164" fill="#fff" stroke="#bbb" />
            <rect x="32" y="22" width="70" height="8" fill="#c62828" />
            {lines.map((l) => (
                <rect key={l.y} x="32" y={l.y} width={l.w} height="4" fill="#9e9e9e" />
            ))}
        </svg>
    );
}

/** A one-second tone as a WAV data URL, so audio files have something to play. */
let toneUrl: string | null = null;
const tone = (): string => {
    if (toneUrl) return toneUrl;
    const rate = 8000;
    const samples = rate;
    const bytes = new Uint8Array(44 + samples);
    const view = new DataView(bytes.buffer);
    const text = (at: number, s: string) => {
        for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i);
    };
    text(0, "RIFF");
    view.setUint32(4, 36 + samples, true);
    text(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    text(36, "data");
    view.setUint32(40, samples, true);
    for (let i = 0; i < samples; i++) {
        const fade = Math.min(1, (samples - i) / 800);
        bytes[44 + i] = 128 + Math.round(40 * fade * Math.sin((2 * Math.PI * 440 * i) / rate));
    }
    let binary = "";
    for (const b of bytes) binary += String.fromCharCode(b);
    toneUrl = \`data:audio/wav;base64,\${btoa(binary)}\`;
    return toneUrl;
};

function MediaPreview({ item }: { item: FileItem }): JSX.Element {
    if (item.kind === "audio")
        return (
            <Stack sx={{ alignItems: "center", gap: 1, py: 1 }}>
                <FileIcon kind="audio" fontSize="large" />
                <Box
                    component="audio"
                    controls
                    preload="none"
                    src={item.url ?? tone()}
                    aria-label={\`Play \${item.name}\`}
                    sx={{ width: "100%" }}
                />
            </Stack>
        );
    return (
        <Box
            component="video"
            controls
            preload="none"
            src={item.url}
            aria-label={\`Play \${item.name}\`}
            sx={{ width: "100%", maxHeight: 220, bgcolor: "common.black", borderRadius: 1 }}
        />
    );
}

/** A preview by file kind: a picture, the first lines, a page, a player, or the type's icon. */
export function FilePreview({ item }: { item: FileItem }): JSX.Element {
    if (item.kind === "image") return <ImagePreview item={item} />;
    if (item.kind === "text" || item.kind === "code") return <TextPreview item={item} />;
    if (item.kind === "pdf") return <PdfPreview item={item} />;
    if (item.kind === "audio" || item.kind === "video") return <MediaPreview item={item} />;
    return (
        <Stack sx={{ alignItems: "center", py: 2, gap: 1 }}>
            <FileIcon kind={item.kind} fontSize="large" />
            <Typography variant="body2" color="text.secondary">
                {isFolder(item)
                    ? \`\${item.children?.length ?? 0} items\`
                    : \`\${typeLabel(item)}, \${formatBytes(item.size)}\`}
            </Typography>
        </Stack>
    );
}
`;export{e as default};