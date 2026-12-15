var e=`import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { IconButton } from "@mui/material";
import { createContext, use, type JSX } from "react";

import {
    dateColumn,
    rowEditActionsColumn,
    textColumn,
    type GridColumnDef,
    type GridRow,
} from "../../../index";
import { assignableRoles, assignableTeams, canChange, canCreate, type Actor } from "./permissions";
import { STATUSES, type User } from "./usersServer";

/** Rows added inline carry this id prefix until the server gives them a real id. */
export const DRAFT_PREFIX = "new-";
export const isDraft = (id: string): boolean => id.startsWith(DRAFT_PREFIX);

/** Deletes one user; the columns stay the same object while it changes. */
export const DeleteContext = createContext<(user: User) => void>(() => {});

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

function DeleteButton({
    row,
    editing,
    actor,
}: {
    row: GridRow<User>;
    editing: boolean;
    actor: Actor;
}): JSX.Element {
    const remove = use(DeleteContext);
    const user = row.original;
    return (
        <IconButton
            size="small"
            className="tg-icon-tight"
            tabIndex={-1}
            aria-label={\`Delete \${user.name || "new user"}\`}
            disabled={editing || isDraft(user.id) || !canChange(actor, user)}
            onClick={() => remove(user)}
        >
            <DeleteOutlineIcon fontSize="small" />
        </IconButton>
    );
}

/** The users table for one signed-in admin: what is editable follows their permissions. */
export const userColumns = (actor: Actor): GridColumnDef<User>[] => {
    const editable = (u: User) => (isDraft(u.id) ? canCreate(actor) : canChange(actor, u));
    return [
        textColumn<User>("name", {
            size: 180,
            meta: {
                editable,
                validate: (v) => (String(v ?? "").trim() ? undefined : "Need a name"),
            },
        }),
        textColumn<User>("email", {
            size: 260,
            flex: 1,
            minSize: 220,
            maxSize: 1000,
            meta: {
                editable,
                validate: (v) =>
                    EMAIL.test(String(v ?? "")) ? undefined : "Need an email address",
            },
        }),
        textColumn<User>("role", {
            size: 110,
            meta: { editable, editorOptions: assignableRoles(actor) },
        }),
        textColumn<User>("team", {
            size: 130,
            meta: { editable, editorOptions: assignableTeams(actor) },
        }),
        textColumn<User>("status", {
            size: 110,
            meta: { editable, editorOptions: STATUSES },
        }),
        dateColumn<User>("lastLogin", {
            header: "Last sign-in",
            size: 190,
            format: { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" },
        }),
        dateColumn<User>("created", {
            size: 140,
            format: { dateStyle: "medium", timeZone: "UTC" },
        }),
        rowEditActionsColumn<User>({
            size: 120,
            getActions: (row, editing) => (
                <DeleteButton row={row} editing={editing} actor={actor} />
            ),
        }),
    ];
};

export const COLUMN_IDS = [
    "name",
    "email",
    "role",
    "team",
    "status",
    "lastLogin",
    "created",
    "actions",
];
`;export{e as default};