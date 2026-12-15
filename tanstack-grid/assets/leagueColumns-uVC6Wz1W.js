var e=`import {
    createGridColumnHelper,
    numberColumn,
    textColumn,
    type GridCellParams,
    type GridColumnDef,
} from "../../../index";
import {
    STAT_GROUPS,
    type Match,
    type MatchEvent,
    type Player,
    type Result,
    type StatKey,
    type Standing,
} from "./leagueSim";

export const FLASH_MS = 900;
export const MOVE_MS = 1000;

const RESULT_NAME: Record<Result, string> = { W: "Win", D: "Draw", L: "Loss" };

/** Five small squares, oldest first. */
export function FormStrip({ form }: { form: readonly Result[] }) {
    return (
        <span
            className="league-form"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a shape with a spoken name, not a picture
            role="img"
            aria-label={\`Form: \${form.map((r) => RESULT_NAME[r]).join(", ")}\`}
        >
            {form.map((r, i) => (
                <span key={i} className={\`league-form-\${r}\`}>
                    {r}
                </span>
            ))}
        </span>
    );
}

const num = (id: keyof Standing & string, header: string, size = 56) =>
    numberColumn<Standing>(id, { header, size, enableGrouping: false });

export const tableColumns: GridColumnDef<Standing>[] = [
    num("rank", "#", 56),
    textColumn<Standing>((s) => s.startRank - s.rank, {
        id: "move",
        header: "Move",
        size: 70,
        enableSorting: false,
        cell: (info) => {
            const by = info.getValue() as number;
            if (by === 0)
                return (
                    <span className="league-same" aria-label="No change">
                        –
                    </span>
                );
            return by > 0 ? (
                <span className="league-up" aria-label={\`Up \${by}\`}>
                    ▲ {by}
                </span>
            ) : (
                <span className="league-down" aria-label={\`Down \${-by}\`}>
                    ▼ {-by}
                </span>
            );
        },
    }),
    textColumn<Standing>("team", {
        header: "Team",
        size: 210,
        cell: (info) => (
            <span className="league-team">
                <span className="league-crest">{info.row.original.short}</span>
                {info.getValue() as string}
            </span>
        ),
    }),
    num("played", "P"),
    num("won", "W"),
    num("drawn", "D"),
    num("lost", "L"),
    num("gf", "GF"),
    num("ga", "GA"),
    numberColumn<Standing>("gd", {
        header: "GD",
        size: 64,
        cell: (info) => {
            const v = info.getValue() as number;
            return v > 0 ? \`+\${v}\` : String(v);
        },
    }),
    numberColumn<Standing>("points", {
        header: "Pts",
        size: 64,
        cell: (info) => <strong>{info.getValue() as number}</strong>,
    }),
    textColumn<Standing>((s) => s.form.join(""), {
        id: "form",
        header: "Form",
        size: 130,
        enableSorting: false,
        cell: (info) => <FormStrip form={info.row.original.form} />,
    }),
];

const EVENT_LABEL: Record<MatchEvent["kind"], string> = {
    goal: "Goal",
    yellow: "Yellow card",
    red: "Red card",
    save: "Save",
    chance: "Chance",
};
export const eventLabel = (e: MatchEvent) => EVENT_LABEL[e.kind];

export const matchColumns: GridColumnDef<Match>[] = [
    textColumn<Match>("status", {
        header: "Status",
        size: 120,
        cell: (info) => {
            const m = info.row.original;
            return m.status === "Live" ? (
                <span className="league-live">{m.minute}′</span>
            ) : (
                m.status
            );
        },
    }),
    textColumn<Match>("home", { header: "Home", size: 200 }),
    textColumn<Match>((m) => \`\${m.homeGoals}–\${m.awayGoals}\`, {
        id: "score",
        header: "Score",
        size: 90,
        enableSorting: false,
        cell: (info) => <strong className="league-score">{info.getValue() as string}</strong>,
    }),
    textColumn<Match>("away", { header: "Away", size: 200 }),
    textColumn<Match>((m) => m.shots.join("–"), { id: "shots", header: "Shots", size: 90 }),
    textColumn<Match>((m) => \`\${m.possession}–\${100 - m.possession}%\`, {
        id: "possession",
        header: "Possession",
        size: 120,
    }),
    numberColumn<Match>((m) => m.events.length, { id: "events", header: "Events", size: 90 }),
];

export const STAT_LABELS: Record<StatKey, string> = {
    apps: "Apps",
    starts: "Starts",
    minutes: "Minutes",
    rating: "Rating",
    age: "Age",
    value: "Value",
    goals: "Goals",
    assists: "Assists",
    shots: "Shots",
    onTarget: "On target",
    xg: "xG",
    xa: "xA",
    bigChances: "Big chances",
    headedGoals: "Headers",
    passes: "Passes",
    passPct: "Pass %",
    keyPasses: "Key passes",
    crosses: "Crosses",
    longBalls: "Long balls",
    throughBalls: "Through balls",
    progPasses: "Progressive",
    touches: "Touches",
    dribbles: "Dribbles",
    dribblesWon: "Dribbles won",
    lostBall: "Lost ball",
    fouled: "Fouled",
    tackles: "Tackles",
    interceptions: "Interceptions",
    clearances: "Clearances",
    blocks: "Blocks",
    aerialsWon: "Aerials won",
    duelsWon: "Duels won",
    fouls: "Fouls",
    yellow: "Yellow",
    red: "Red",
    offsides: "Offsides",
    saves: "Saves",
    cleanSheets: "Clean sheets",
    conceded: "Conceded",
    penSaved: "Pens saved",
};

const helper = createGridColumnHelper<Player>();
const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    notation: "compact",
    maximumFractionDigits: 1,
});

export const playerColumns: GridColumnDef<Player>[] = [
    helper.group({
        id: "player",
        header: "Player",
        columns: [
            textColumn<Player>("name", { header: "Name", size: 170 }),
            textColumn<Player>("team", { header: "Team", size: 76 }),
            textColumn<Player>("position", { header: "Pos", size: 70 }),
        ],
    }),
    ...Object.entries(STAT_GROUPS).map(([group, keys]) =>
        helper.group({
            id: group.toLowerCase(),
            header: group,
            columns: (keys as readonly StatKey[]).map((key) =>
                numberColumn<Player>(key, {
                    header: STAT_LABELS[key],
                    size: key === "value" ? 96 : Math.max(72, STAT_LABELS[key].length * 9 + 28),
                    locale: "en-US",
                    ...(key === "value" && {
                        cell: (info) => money.format(info.getValue() as number),
                    }),
                }),
            ),
        }),
    ),
] as GridColumnDef<Player>[];

/** Flashes a cell whose value changed in the last 900 ms; the class alternates so each change restarts it. */
export const flashClass = <T extends { changed: Readonly<Record<string, number>> }>({
    field,
    row,
}: GridCellParams<T>): string | undefined => {
    const at = row.changed[field === "score" ? "homeGoals" : field];
    const also = field === "score" ? row.changed.awayGoals : undefined;
    const last = Math.max(at ?? 0, also ?? 0);
    if (!last || performance.now() - last > FLASH_MS) return undefined;
    return \`league-flash-\${Math.floor(last) % 2}\`;
};
`;export{e as default};