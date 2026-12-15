var e=`import { pick, seededRandom } from "../../data/d3-random";

export type FileKind =
    | "folder"
    | "image"
    | "video"
    | "audio"
    | "document"
    | "spreadsheet"
    | "pdf"
    | "code"
    | "text"
    | "archive"
    | "other";

export interface FileItem {
    id: string;
    name: string;
    kind: FileKind;
    /** Bytes; a folder's is the sum of what it holds, NaN until the background pass sums it. */
    size: number;
    modified: Date;
    created: Date;
    owner: string;
    /** Tag names joined by ", ". */
    tags: string;
    starred: boolean;
    comment: string;
    /** Folders only. */
    children?: FileItem[];
    /** In the Trash: the folder it was deleted from. */
    trashedFrom?: string;
    /** Dropped files: an object URL for images, audio, video and PDFs. */
    url?: string;
    /** Text files made here or dropped in. */
    text?: string;
    /** The ".." row only: the parent folder's name. */
    upTo?: string;
}

export const ROOT_ID = "root";
export const HOME_ID = "home";
export const TRASH_ID = "trash";
/** The ".." row: the list's \`pinnedRows\` row for the parent folder, never in the drive. */
export const UP_ID = "up";

export const isUp = (item: FileItem): boolean => item.id === UP_ID;

const TYPES: Record<string, { kind: FileKind; label: string }> = {
    jpg: { kind: "image", label: "JPEG image" },
    jpeg: { kind: "image", label: "JPEG image" },
    png: { kind: "image", label: "PNG image" },
    gif: { kind: "image", label: "GIF image" },
    svg: { kind: "image", label: "SVG image" },
    webp: { kind: "image", label: "WebP image" },
    mp4: { kind: "video", label: "MP4 video" },
    webm: { kind: "video", label: "WebM video" },
    mp3: { kind: "audio", label: "MP3 audio" },
    wav: { kind: "audio", label: "WAV audio" },
    docx: { kind: "document", label: "Word document" },
    xlsx: { kind: "spreadsheet", label: "Excel workbook" },
    csv: { kind: "spreadsheet", label: "CSV file" },
    pdf: { kind: "pdf", label: "PDF document" },
    ts: { kind: "code", label: "TypeScript" },
    tsx: { kind: "code", label: "TypeScript JSX" },
    js: { kind: "code", label: "JavaScript" },
    json: { kind: "code", label: "JSON" },
    css: { kind: "code", label: "CSS" },
    html: { kind: "code", label: "HTML" },
    md: { kind: "text", label: "Markdown" },
    txt: { kind: "text", label: "Text" },
    zip: { kind: "archive", label: "ZIP archive" },
};

export const extensionOf = (name: string): string => {
    const dot = name.lastIndexOf(".");
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};

export const isFolder = (item: FileItem): boolean => item.kind === "folder";

export const typeLabel = (item: FileItem): string => {
    if (isFolder(item)) return "Folder";
    const ext = extensionOf(item.name);
    return TYPES[ext]?.label ?? (ext ? \`\${ext.toUpperCase()} file\` : "File");
};

export const kindOfName = (name: string): FileKind => TYPES[extensionOf(name)]?.kind ?? "other";

/** Text the preview can show and a drag out can carry. */
export const isTextKind = (kind: FileKind): boolean => kind === "text" || kind === "code";

const UNITS = ["B", "KB", "MB", "GB", "TB"];

export const formatBytes = (bytes: number): string => {
    if (!Number.isFinite(bytes)) return "";
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < UNITS.length - 1) {
        value /= 1024;
        unit++;
    }
    return \`\${unit === 0 ? value : value.toFixed(value < 10 ? 1 : 0)} \${UNITS[unit]}\`;
};

const BYTES = new Intl.NumberFormat("en-US");
export const exactBytes = (bytes: number): string =>
    Number.isFinite(bytes) ? \`\${BYTES.format(bytes)} bytes\` : "Calculating";

const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const FULL_DATE = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
});
export const LONG_DATE = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
});
export const DAY = 86_400_000;

export const startOfDay = (ms: number): number => {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
};

/** "Today 14:03", "Yesterday 09:12", "Mon 18:40" this week, "12 Nov", then "12 Nov 2024". */
export const relativeDate = (date: Date, now = Date.now()): string => {
    const ms = date.getTime();
    const today = startOfDay(now);
    if (ms >= today) return \`Today \${TIME.format(date)}\`;
    if (ms >= today - DAY) return \`Yesterday \${TIME.format(date)}\`;
    if (ms >= today - 6 * DAY) return \`\${WEEKDAY.format(date)} \${TIME.format(date)}\`;
    if (date.getFullYear() === new Date(now).getFullYear()) return DAY_MONTH.format(date);
    return FULL_DATE.format(date);
};

export const TAGS = [
    { name: "Work", color: "#1e88e5" },
    { name: "Personal", color: "#43a047" },
    { name: "Urgent", color: "#e53935" },
    { name: "Review", color: "#fb8c00" },
    { name: "Archive", color: "#8e24aa" },
] as const;
export const TAG_NAMES: readonly string[] = TAGS.map((t) => t.name);
export const tagColor = (name: string): string =>
    TAGS.find((t) => t.name === name)?.color ?? "#757575";
export const tagList = (tags: string): string[] =>
    tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

const OWNERS = ["Ana Novak", "Ben Ito", "Cleo Park", "Dan Ruiz"];

export const sumSizes = (children: readonly FileItem[]): number => {
    let total = 0;
    for (const child of children) total += child.size;
    return total;
};

const latest = (children: FileItem[], fallback: Date): Date => {
    let ms = fallback.getTime();
    for (const child of children) ms = Math.max(ms, child.modified.getTime());
    return new Date(ms);
};

let nextId = 0;
/** Ids for items made after the drive was generated. */
export const newId = (): string => \`u\${++nextId}\`;

export const blankItem = (name: string, kind: FileKind, owner = OWNERS[0]): FileItem => {
    const now = new Date();
    return {
        id: newId(),
        name,
        kind,
        size: 0,
        modified: now,
        created: now,
        owner,
        tags: "",
        starred: false,
        comment: "",
        ...(kind === "folder" ? { children: [] } : {}),
    };
};

interface Maker {
    file: (name: string, minKb: number, maxKb: number, days?: number) => FileItem;
    folder: (name: string, children: FileItem[], lazySize?: boolean) => FileItem;
    random: () => number;
}

/** Dates count back from now, so relative dates read the same every day. */
const makerFor = (seed: number, prefix: string): Maker => {
    const random = seededRandom(seed);
    const now = Date.now();
    let next = 0;
    const id = () => \`\${prefix}\${++next}\`;
    const date = (days: number) => new Date(now - Math.floor(random() * days * DAY));
    const tagsFor = () => {
        const r = random();
        if (r > 0.12) return "";
        return r > 0.04 ? TAGS[Math.floor(random() * 3)].name : "Work, Review";
    };
    return {
        random,
        file: (name, minKb, maxKb, days = 900) => {
            const modified = date(days);
            return {
                id: id(),
                name,
                kind: kindOfName(name),
                size: Math.round((minKb + random() * (maxKb - minKb)) * 1024),
                modified,
                created: new Date(modified.getTime() - Math.floor(random() * 200 * DAY)),
                owner: pick(random, OWNERS),
                tags: tagsFor(),
                starred: random() < 0.02,
                comment: "",
            };
        },
        folder: (name, children, lazySize = false) => {
            const modified = latest(children, date(1200));
            return {
                id: id(),
                name,
                kind: "folder",
                size: lazySize ? NaN : sumSizes(children),
                modified,
                created: new Date(modified.getTime() - 400 * DAY),
                owner: OWNERS[0],
                tags: "",
                starred: false,
                comment: "",
                children,
            };
        },
    };
};

const withRoot = (home: FileItem): FileItem => {
    home.id = HOME_ID;
    const trash: FileItem = { ...blankItem("Trash", "folder"), id: TRASH_ID };
    return { ...blankItem("", "folder"), id: ROOT_ID, children: [home, trash] };
};

/** The sample drive: about 9,000 files, one folder with 8,000 photos and two empty folders. */
export const makeDrive = (): FileItem => {
    const { file, folder, random } = makerFor(2026, "n");
    const many = (count: number, make: (i: number) => FileItem) =>
        Array.from({ length: count }, (_, i) => make(i + 1));
    const pad = (n: number, width: number) => String(n).padStart(width, "0");

    const CITIES = ["Lisbon", "Oslo", "Prague", "Vienna", "Kyoto"];
    const ARTISTS = ["Blue Hours", "Northern Lines", "The Quiet Rooms", "Satellite Bloom"];
    const TOPICS = ["budget", "roadmap", "hiring", "pricing", "retro", "launch", "audit"];
    const MODULES = ["grid", "table", "filter", "sort", "export", "editor", "scroll", "theme"];
    const DOWNLOADS = [
        "setup.zip",
        "manual.pdf",
        "photo.jpg",
        "data.xlsx",
        "notes.txt",
        "track.mp3",
    ];

    return withRoot(
        folder("Home", [
            folder("Documents", [
                folder("Invoices", [
                    folder(
                        "2025",
                        many(60, (i) => file(\`Invoice 2025-\${pad(i, 3)}.pdf\`, 40, 300, 700)),
                    ),
                    folder(
                        "2026",
                        many(48, (i) => file(\`Invoice 2026-\${pad(i, 3)}.pdf\`, 40, 300, 330)),
                    ),
                ]),
                folder(
                    "Contracts",
                    many(25, (i) =>
                        file(\`Contract \${pick(random, CITIES)} \${pad(i, 2)}.docx\`, 30, 900),
                    ),
                ),
                folder(
                    "Reports",
                    many(30, (i) =>
                        file(\`Report \${pick(random, TOPICS)} Q\${(i % 4) + 1}.xlsx\`, 20, 2_000),
                    ),
                ),
                folder("New folder", []),
                file("Notes.txt", 1, 12, 3),
                file("Plan.md", 2, 20, 1),
            ]),
            folder("Photos", [
                folder(
                    "Camera roll",
                    many(8_000, (i) => file(\`IMG_\${pad(i, 5)}.jpg\`, 1_500, 6_000)),
                ),
                folder(
                    "Holidays",
                    CITIES.map((city) =>
                        folder(
                            city,
                            many(40 + Math.floor(random() * 60), (i) =>
                                file(\`\${city} \${pad(i, 3)}.jpg\`, 2_000, 7_000),
                            ),
                        ),
                    ),
                ),
                folder(
                    "Screenshots",
                    many(300, (i) => file(\`Screenshot \${pad(i, 4)}.png\`, 80, 900, 20)),
                ),
            ]),
            folder(
                "Music",
                ARTISTS.map((artist) =>
                    folder(
                        artist,
                        many(12, (i) => file(\`\${pad(i, 2)} Track \${i}.mp3\`, 3_000, 9_000)),
                    ),
                ),
            ),
            folder(
                "Videos",
                many(40, (i) => file(\`Clip \${pad(i, 3)}.mp4\`, 40_000, 900_000)),
            ),
            folder("Projects", [
                folder("tanstack-grid", [
                    folder(
                        "src",
                        many(120, (i) =>
                            file(\`\${pick(random, MODULES)}\${i}.ts\${i % 3 ? "" : "x"}\`, 1, 60, 10),
                        ),
                    ),
                    folder(
                        "docs",
                        many(15, (i) => file(\`guide-\${pad(i, 2)}.md\`, 2, 40, 120)),
                    ),
                    file("package.json", 1, 4, 30),
                    file("README.md", 2, 12, 30),
                    file(".gitignore", 0.1, 1, 300),
                ]),
                folder("website", [
                    folder(
                        "pages",
                        many(24, (i) => file(\`page-\${pad(i, 2)}.tsx\`, 1, 30, 200)),
                    ),
                    file("package.json", 1, 4, 200),
                ]),
            ]),
            folder(
                "Downloads",
                many(200, (i) => file(\`\${pad(i, 3)}-\${pick(random, DOWNLOADS)}\`, 10, 50_000, 60)),
            ),
            folder("Archive", []),
        ]),
    );
};

export const BIG_FOLDERS = 5_000;
export const BIG_FILES = 100_000;

/** 100,000 files in 5,000 folders; folder sizes start unknown and fill in the background. */
export const makeBigDrive = (): FileItem => {
    const { file, folder, random } = makerFor(7, "b");
    const EXT = ["jpg", "pdf", "docx", "xlsx", "txt", "ts", "mp3", "zip", "png", "md"];
    const WORDS = ["alpha", "delta", "orbit", "maple", "river", "stone", "cloud", "ember"];
    // Home, 10 areas and 100 projects hold folders only; the rest hold the files.
    const leaves = BIG_FOLDERS - 111;
    const perLeaf = Math.floor(BIG_FILES / leaves);
    const remainder = BIG_FILES - perLeaf * leaves;
    let folders = 1;
    let leafCount = 0;
    const leaf = (label: string): FileItem => {
        folders++;
        const count = perLeaf + (leafCount++ < remainder ? 1 : 0);
        const children = Array.from({ length: count }, (_, i) => {
            const ext = EXT[i % EXT.length];
            return file(\`\${pick(random, WORDS)}-\${label}-\${i + 1}.\${ext}\`, 1, 4_000, 1_500);
        });
        return folder(\`Folder \${label}\`, children, true);
    };
    // 10 areas of 10 projects of 48 folders, then more folders until there are 5,000.
    const areas = Array.from({ length: 10 }, (_, a) => {
        folders++;
        const projects = Array.from({ length: 10 }, (_, p) => {
            folders++;
            const label = \`\${a + 1}.\${p + 1}\`;
            const leaves = Array.from({ length: 48 }, (_, f) => leaf(\`\${label}.\${f + 1}\`));
            return folder(\`Project \${label}\`, leaves, true);
        });
        return folder(\`Area \${a + 1}\`, projects, true);
    });
    let extra = 0;
    while (folders < BIG_FOLDERS) areas[extra % 10].children!.push(leaf(\`x\${++extra}\`));
    return withRoot(folder("Home", areas, true));
};

/** Folders under \`root\`, children first, so each sum reads finished children. */
export const foldersBottomUp = (root: FileItem): FileItem[] => {
    const out: FileItem[] = [];
    const walk = (folder: FileItem) => {
        for (const child of folder.children ?? []) if (child.children) walk(child);
        out.push(folder);
    };
    walk(root);
    return out;
};

export interface FileIndex {
    get(id: string): FileItem | undefined;
    parentOf(id: string): FileItem | undefined;
    /** Folders from Home or Trash down to \`id\`, \`id\` included. */
    pathTo(id: string): FileItem[];
    /** Every file and folder under Home. */
    all(): FileItem[];
}

export const indexDrive = (root: FileItem): FileIndex => {
    const items = new Map<string, FileItem>();
    const parents = new Map<string, FileItem>();
    let home: FileItem[] | null = null;
    const walk = (folder: FileItem) => {
        items.set(folder.id, folder);
        for (const child of folder.children ?? []) {
            parents.set(child.id, folder);
            if (child.children) walk(child);
            else items.set(child.id, child);
        }
    };
    walk(root);
    return {
        get: (id) => items.get(id),
        parentOf: (id) => {
            const parent = parents.get(id);
            return parent?.id === ROOT_ID ? undefined : parent;
        },
        pathTo: (id) => {
            const path: FileItem[] = [];
            for (let item = items.get(id); item && item.id !== ROOT_ID; item = parents.get(item.id))
                path.unshift(item);
            return path;
        },
        all: () => {
            if (home) return home;
            const out: FileItem[] = [];
            const collect = (folder: FileItem) => {
                for (const child of folder.children ?? []) {
                    out.push(child);
                    if (child.children) collect(child);
                }
            };
            const start = items.get(HOME_ID);
            if (start) collect(start);
            return (home = out);
        },
    };
};

export const pathText = (path: readonly FileItem[]): string =>
    \`/\${path.map((f) => f.name).join("/")}\`;
`;export{e as default};