var e=`import { ROLES, TEAMS, type Role, type Team, type User } from "./usersServer";

/** The signed-in admin: what they may change depends on who they are. */
export interface Actor {
    id: string;
    label: string;
    kind: "admin" | "lead" | "viewer";
    /** A lead manages one team only. */
    team?: Team;
}

export const ACTORS: readonly Actor[] = [
    { id: "ada", label: "Ada, admin", kind: "admin" },
    { id: "ben", label: "Ben, Support lead", kind: "lead", team: "Support" },
    { id: "cleo", label: "Cleo, viewer", kind: "viewer" },
];

/** Admins change everyone but owners; a lead changes editors and viewers of their team. */
export const canChange = (actor: Actor, user: Pick<User, "role" | "team">): boolean => {
    if (actor.kind === "admin") return user.role !== "Owner";
    if (actor.kind === "lead")
        return user.team === actor.team && (user.role === "Editor" || user.role === "Viewer");
    return false;
};

export const canCreate = (actor: Actor): boolean => actor.kind !== "viewer";

export const assignableRoles = (actor: Actor): readonly Role[] =>
    actor.kind === "admin"
        ? ROLES.filter((r) => r !== "Owner")
        : actor.kind === "lead"
          ? ["Editor", "Viewer"]
          : [];

export const assignableTeams = (actor: Actor): readonly Team[] =>
    actor.kind === "lead" && actor.team ? [actor.team] : TEAMS;
`;export{e as default};