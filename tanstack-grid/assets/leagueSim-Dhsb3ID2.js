var e=`import { pick, seededRandom } from "../../data/d3-random";

export type Result = "W" | "D" | "L";
export type Position = "GK" | "DF" | "MF" | "FW";

export interface Team {
    id: string;
    name: string;
    short: string;
    /** 0.6 to 1.4: scales its goal chances. */
    strength: number;
}

export interface Standing {
    id: string;
    team: string;
    short: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    gd: number;
    points: number;
    /** Last five results, oldest first; a live match counts as it stands. */
    form: Result[];
    rank: number;
    /** Rank when the match day started: the arrow compares against it. */
    startRank: number;
    /** Bumps on every rank change, so the move animation restarts. */
    moveSeq: number;
    moveDir: -1 | 0 | 1;
    /** \`performance.now()\` of the last change per field, for the flash. */
    changed: Readonly<Record<string, number>>;
}

/** Stat columns, in groups; every one is a number on \`Player\`. */
export const STAT_GROUPS = {
    General: ["apps", "starts", "minutes", "rating", "age", "value"],
    Attack: ["goals", "assists", "shots", "onTarget", "xg", "xa", "bigChances", "headedGoals"],
    Passing: [
        "passes",
        "passPct",
        "keyPasses",
        "crosses",
        "longBalls",
        "throughBalls",
        "progPasses",
    ],
    Possession: ["touches", "dribbles", "dribblesWon", "lostBall", "fouled"],
    Defense: ["tackles", "interceptions", "clearances", "blocks", "aerialsWon", "duelsWon"],
    Discipline: ["fouls", "yellow", "red", "offsides"],
    Goalkeeping: ["saves", "cleanSheets", "conceded", "penSaved"],
} as const;
export type StatKey = (typeof STAT_GROUPS)[keyof typeof STAT_GROUPS][number];
export const STAT_KEYS = Object.values(STAT_GROUPS).flat() as StatKey[];

export type Player = {
    id: string;
    name: string;
    teamId: string;
    team: string;
    position: Position;
    number: number;
    changed: Readonly<Record<string, number>>;
} & Record<StatKey, number>;

export interface MatchEvent {
    minute: number;
    kind: "goal" | "yellow" | "red" | "save" | "chance";
    teamId: string;
    player: string;
    assist?: string;
}

export interface Match {
    id: string;
    round: number;
    homeId: string;
    awayId: string;
    home: string;
    away: string;
    homeGoals: number;
    awayGoals: number;
    minute: number;
    status: "Scheduled" | "Live" | "Full time";
    shots: [number, number];
    possession: number;
    events: MatchEvent[];
    changed: Readonly<Record<string, number>>;
}

const PLACES = [
    "Riverton",
    "Northgate",
    "Ashford",
    "Kingsbridge",
    "Elmstead",
    "Harbor City",
    "Westvale",
    "Stonecross",
    "Brightwater",
    "Oakmere",
    "Fairhaven",
    "Redcliff",
    "Millbrook",
    "Eastport",
    "Highfield",
    "Silverlake",
    "Thornbury",
    "Clearwater",
    "Granton",
    "Lakeside",
];
const SUFFIX = ["FC", "United", "Athletic", "Rovers", "City", "Town", "Albion", "Wanderers"];
const FIRST = [
    "Leo",
    "Max",
    "Sam",
    "Tom",
    "Luca",
    "Noah",
    "Eli",
    "Jon",
    "Kai",
    "Ben",
    "Dan",
    "Ivo",
    "Oli",
    "Ari",
    "Theo",
    "Milo",
    "Finn",
    "Ezra",
    "Rui",
    "Jan",
];
const LAST = [
    "Hart",
    "Vega",
    "Moss",
    "Reyes",
    "Kane",
    "Novak",
    "Silva",
    "Berg",
    "Costa",
    "Lund",
    "Okafor",
    "Ruiz",
    "Weiss",
    "Marek",
    "Duarte",
    "Holm",
    "Petit",
    "Sousa",
    "Kral",
    "Brandt",
    "Ito",
    "Adeyemi",
    "Fox",
    "Lima",
];
const SQUAD: readonly Position[] = [
    "GK",
    "GK",
    "DF",
    "DF",
    "DF",
    "DF",
    "DF",
    "DF",
    "DF",
    "DF",
    "MF",
    "MF",
    "MF",
    "MF",
    "MF",
    "MF",
    "MF",
    "MF",
    "FW",
    "FW",
    "FW",
    "FW",
    "FW",
    "MF",
    "DF",
];
export const ROUNDS = 38;
const START_ROUND = 20;

/** Double round robin by the circle method: round r's ten pairs of team indexes. */
const fixtures = (n: number): [number, number][][] => {
    const ids = Array.from({ length: n }, (_, i) => i);
    const half: [number, number][][] = [];
    for (let r = 0; r < n - 1; r++) {
        const pairs: [number, number][] = [];
        for (let i = 0; i < n / 2; i++) {
            const a = ids[i];
            const b = ids[n - 1 - i];
            pairs.push(r % 2 ? [b, a] : [a, b]);
        }
        half.push(pairs);
        ids.splice(1, 0, ids.pop()!);
    }
    return [...half, ...half.map((round) => round.map(([a, b]) => [b, a] as [number, number]))];
};

const round1 = (n: number) => Math.round(n * 10) / 10;

interface Tally {
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    form: Result[];
}

/** A season with 19 rounds played and a live match day that runs a minute per \`step\`. */
export class LeagueSim {
    readonly teams: Team[];
    private readonly random: () => number;
    private readonly schedule: [number, number][][];
    private readonly tallies = new Map<string, Tally>();
    private readonly playersById = new Map<string, Player>();
    private readonly squads = new Map<string, Player[]>();
    round = START_ROUND;
    matches: Match[] = [];
    standings: Standing[] = [];
    players: Player[] = [];

    constructor(seed = 38) {
        this.random = seededRandom(seed);
        const random = this.random;
        const places = PLACES.slice();
        this.teams = places.map((place, i) => ({
            id: \`t\${i + 1}\`,
            name: \`\${place} \${pick(random, SUFFIX)}\`,
            short: place.slice(0, 3).toUpperCase(),
            strength: round1(0.65 + random() * 0.7),
        }));
        for (const team of this.teams) {
            this.tallies.set(team.id, {
                played: 0,
                won: 0,
                drawn: 0,
                lost: 0,
                gf: 0,
                ga: 0,
                form: [],
            });
            const squad = SQUAD.map((position, k) => this.makePlayer(team, position, k));
            this.squads.set(team.id, squad);
            for (const p of squad) this.playersById.set(p.id, p);
        }
        this.schedule = fixtures(this.teams.length);
        for (let r = 1; r < START_ROUND; r++) this.playRoundAtOnce(r);
        this.players = [...this.playersById.values()];
        this.startRound();
    }

    private makePlayer(team: Team, position: Position, k: number): Player {
        const r = this.random;
        const apps = Math.floor(10 + r() * 9);
        const starts = Math.min(apps, Math.floor(apps * (0.5 + r() * 0.5)));
        const attack =
            position === "FW" ? 1 : position === "MF" ? 0.45 : position === "DF" ? 0.1 : 0;
        const defend =
            position === "DF" ? 1 : position === "MF" ? 0.5 : position === "GK" ? 0.2 : 0.15;
        const gk = position === "GK";
        const n = (scale: number) => Math.round(apps * scale * (0.6 + r() * 0.8));
        const goals = n(0.35 * attack * team.strength);
        const passes = n(gk ? 22 : 30 + 25 * (1 - attack / 2));
        const p = {
            id: \`\${team.id}-\${k + 1}\`,
            name: \`\${pick(r, FIRST)} \${pick(r, LAST)}\`,
            teamId: team.id,
            team: team.short,
            position,
            number: k + 1,
            changed: {},
            apps,
            starts,
            minutes: starts * 90 + (apps - starts) * 25,
            rating: round1(6 + r() * 1.6),
            age: 18 + Math.floor(r() * 17),
            value: Math.round(1 + r() * 60 * team.strength) * 1e6,
            goals,
            assists: n(0.22 * (attack + 0.2)),
            shots: goals * 3 + n(attack),
            onTarget: goals + n(attack * 0.6),
            xg: round1(goals * (0.8 + r() * 0.4)),
            xa: round1(apps * 0.1 * attack * r()),
            bigChances: n(0.3 * attack),
            headedGoals: Math.floor(goals * r() * 0.4),
            passes,
            passPct: Math.round(68 + r() * 25),
            keyPasses: n(1.2 * (attack + 0.1)),
            crosses: n(position === "DF" || position === "MF" ? 1.5 : 0.4),
            longBalls: n(gk ? 6 : 2),
            throughBalls: n(0.3 * attack),
            progPasses: n(3 * (1 - attack / 2)),
            touches: passes + n(15),
            dribbles: n(2 * attack + 0.3),
            dribblesWon: n(1.1 * attack + 0.1),
            lostBall: n(1.5),
            fouled: n(1.1),
            tackles: n(2 * defend),
            interceptions: n(1.4 * defend),
            clearances: n(3 * defend),
            blocks: n(0.6 * defend),
            aerialsWon: n(1.8 * defend),
            duelsWon: n(5 * (defend + attack / 2)),
            fouls: n(1.1),
            yellow: Math.floor(r() * 6 * (gk ? 0.2 : 1)),
            red: r() < 0.06 ? 1 : 0,
            offsides: n(0.5 * attack),
            saves: gk ? n(3) : 0,
            cleanSheets: gk ? Math.floor(starts * 0.3) : 0,
            conceded: gk ? Math.floor(starts * 1.2) : 0,
            penSaved: gk && r() < 0.3 ? 1 : 0,
        } satisfies Player;
        return p;
    }

    private playRoundAtOnce(round: number) {
        for (const [h, a] of this.schedule[round - 1]) {
            const home = this.teams[h];
            const away = this.teams[a];
            let hg = 0;
            let ag = 0;
            for (let m = 0; m < 90; m++) {
                if (this.random() < 0.0145 * home.strength * 1.1) hg++;
                if (this.random() < 0.0145 * away.strength) ag++;
            }
            this.record(home.id, hg, ag);
            this.record(away.id, ag, hg);
        }
    }

    private record(teamId: string, gf: number, ga: number) {
        const t = this.tallies.get(teamId)!;
        t.played++;
        t.gf += gf;
        t.ga += ga;
        const result: Result = gf > ga ? "W" : gf === ga ? "D" : "L";
        if (result === "W") t.won++;
        else if (result === "D") t.drawn++;
        else t.lost++;
        t.form = [...t.form, result].slice(-5);
    }

    /** Sets up the next round's matches and the rank arrows' starting point. */
    startRound(): void {
        const pairs = this.schedule[this.round - 1] ?? [];
        this.matches = pairs.map(([h, a], i) => {
            const home = this.teams[h];
            const away = this.teams[a];
            return {
                id: \`r\${this.round}m\${i + 1}\`,
                round: this.round,
                homeId: home.id,
                awayId: away.id,
                home: home.name,
                away: away.name,
                homeGoals: 0,
                awayGoals: 0,
                minute: 0,
                status: "Scheduled",
                shots: [0, 0],
                possession: 50,
                events: [],
                changed: {},
            };
        });
        this.standings = this.rank(this.standings, 0);
        this.standings = this.standings.map((s) => ({ ...s, startRank: s.rank, moveDir: 0 }));
    }

    get done(): boolean {
        return this.matches.every((m) => m.status === "Full time");
    }

    /** Plays one minute of every match; true when anything on screen changed. */
    step(now: number): boolean {
        if (this.done) return false;
        let scored = false;
        const touched = new Map<string, Player>();
        const bump = (p: Player, patch: Partial<Record<StatKey, number>>) => {
            const base = touched.get(p.id) ?? p;
            const next = { ...base, changed: { ...base.changed } } as Player;
            for (const [k, v] of Object.entries(patch) as [StatKey, number][]) {
                next[k] = round1(base[k] + v);
                (next.changed as Record<string, number>)[k] = now;
            }
            touched.set(p.id, next);
            this.playersById.set(p.id, next);
        };
        this.matches = this.matches.map((m) => {
            if (m.status === "Full time") return m;
            const minute = m.minute + 1;
            const next: Match = {
                ...m,
                minute,
                status: minute >= 90 ? "Full time" : "Live",
                changed: { ...m.changed, minute: now },
            };
            for (const side of [0, 1] as const) {
                const team = this.teams.find((t) => t.id === (side ? m.awayId : m.homeId))!;
                const squad = this.squads.get(team.id)!;
                const outfield = () =>
                    this.current(
                        pick(
                            this.random,
                            squad.filter((p) => p.position !== "GK"),
                        ),
                    );
                const attackers = () =>
                    this.current(
                        pick(
                            this.random,
                            squad.filter((p) => p.position === "FW" || p.position === "MF"),
                        ),
                    );
                const chance = 0.0145 * team.strength * (side ? 1 : 1.1);
                const roll = this.random();
                if (roll < chance) {
                    const scorer = attackers();
                    const helper = this.random() < 0.7 ? outfield() : undefined;
                    bump(scorer, { goals: 1, shots: 1, onTarget: 1, xg: 0.3, rating: 0.3 });
                    if (helper && helper.id !== scorer.id)
                        bump(helper, { assists: 1, keyPasses: 1, rating: 0.2 });
                    if (side) next.awayGoals++;
                    else next.homeGoals++;
                    next.shots = side
                        ? [next.shots[0], next.shots[1] + 1]
                        : [next.shots[0] + 1, next.shots[1]];
                    next.events = [
                        ...next.events,
                        {
                            minute,
                            kind: "goal",
                            teamId: team.id,
                            player: scorer.name,
                            assist: helper?.id !== scorer.id ? helper?.name : undefined,
                        },
                    ];
                    next.changed = { ...next.changed, [side ? "awayGoals" : "homeGoals"]: now };
                    scored = true;
                } else if (roll < chance * 4) {
                    const shooter = attackers();
                    bump(shooter, { shots: 1, xg: 0.1 });
                    next.shots = side
                        ? [next.shots[0], next.shots[1] + 1]
                        : [next.shots[0] + 1, next.shots[1]];
                    if (this.random() < 0.3) {
                        const other = this.squads
                            .get(side ? m.homeId : m.awayId)!
                            .find((p) => p.position === "GK")!;
                        bump(this.current(other), { saves: 1 });
                        next.events = [
                            ...next.events,
                            {
                                minute,
                                kind: "save",
                                teamId: side ? m.homeId : m.awayId,
                                player: this.current(other).name,
                            },
                        ];
                    }
                } else if (roll < chance * 4 + 0.004) {
                    const fouler = outfield();
                    const red = this.random() < 0.06;
                    bump(
                        fouler,
                        red
                            ? { red: 1, fouls: 1, rating: -1 }
                            : { yellow: 1, fouls: 1, rating: -0.2 },
                    );
                    next.events = [
                        ...next.events,
                        {
                            minute,
                            kind: red ? "red" : "yellow",
                            teamId: team.id,
                            player: fouler.name,
                        },
                    ];
                }
            }
            next.possession = Math.round(
                Math.max(30, Math.min(70, m.possession + (this.random() - 0.5) * 4)),
            );
            return next;
        });
        if (touched.size) this.players = this.players.map((p) => touched.get(p.id) ?? p);
        if (scored) this.standings = this.rank(this.standings, now);
        return true;
    }

    private current(p: Player): Player {
        return this.playersById.get(p.id) ?? p;
    }

    /** Next match day: the finished round goes into the tallies. */
    nextRound(): boolean {
        if (!this.done || this.round >= ROUNDS) return false;
        for (const m of this.matches) {
            this.record(m.homeId, m.homeGoals, m.awayGoals);
            this.record(m.awayId, m.awayGoals, m.homeGoals);
        }
        this.round++;
        this.startRound();
        return true;
    }

    /** The live table: tallies plus the scores as they stand; unchanged rows keep their objects. */
    private rank(previous: Standing[], now: number): Standing[] {
        const before = new Map(previous.map((s) => [s.id, s]));
        const live = new Map<string, [number, number]>();
        for (const m of this.matches) {
            if (m.status === "Scheduled") continue;
            live.set(m.homeId, [m.homeGoals, m.awayGoals]);
            live.set(m.awayId, [m.awayGoals, m.homeGoals]);
        }
        const rows = this.teams.map((team) => {
            const t = this.tallies.get(team.id)!;
            const score = live.get(team.id);
            const extra = score
                ? score[0] > score[1]
                    ? "W"
                    : score[0] === score[1]
                      ? "D"
                      : "L"
                : undefined;
            const won = t.won + (extra === "W" ? 1 : 0);
            const drawn = t.drawn + (extra === "D" ? 1 : 0);
            const lost = t.lost + (extra === "L" ? 1 : 0);
            const gf = t.gf + (score?.[0] ?? 0);
            const ga = t.ga + (score?.[1] ?? 0);
            return {
                team,
                played: t.played + (score ? 1 : 0),
                won,
                drawn,
                lost,
                gf,
                ga,
                gd: gf - ga,
                points: won * 3 + drawn,
                form: extra ? [...t.form, extra as Result].slice(-5) : t.form,
            };
        });
        rows.sort(
            (a, b) =>
                b.points - a.points ||
                b.gd - a.gd ||
                b.gf - a.gf ||
                a.team.name.localeCompare(b.team.name),
        );
        return rows.map((r, i): Standing => {
            const old = before.get(r.team.id);
            const rank = i + 1;
            const fields = {
                played: r.played,
                won: r.won,
                drawn: r.drawn,
                lost: r.lost,
                gf: r.gf,
                ga: r.ga,
                gd: r.gd,
                points: r.points,
            };
            const changed: Record<string, number> = { ...old?.changed };
            let differs = !old || old.rank !== rank || old.form.join("") !== r.form.join("");
            for (const [k, v] of Object.entries(fields)) {
                if (old && (old as unknown as Record<string, number>)[k] !== v) {
                    changed[k] = now;
                    differs = true;
                }
            }
            if (!differs && old) return old;
            const moveDir =
                old && old.rank !== rank ? (rank < old.rank ? 1 : -1) : (old?.moveDir ?? 0);
            if (old && old.rank !== rank) changed.rank = now;
            return {
                id: r.team.id,
                team: r.team.name,
                short: r.team.short,
                ...fields,
                form: r.form,
                rank,
                startRank: old?.startRank ?? rank,
                moveSeq: (old?.moveSeq ?? 0) + (old && old.rank !== rank ? 1 : 0),
                moveDir,
                changed,
            };
        });
    }
}
`;export{e as default};