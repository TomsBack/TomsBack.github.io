var e=`import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Stack,
    TextField,
} from "@mui/material";
import { useRef, useState, type JSX } from "react";

import { assignableRoles, assignableTeams, type Actor } from "./permissions";
import type { UserInput } from "./usersServer";

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

/** New user form; \`onSave\` rejects with the server's message, which shows above the buttons. */
export function UserDialog({
    actor,
    onSave,
    onClose,
}: {
    actor: Actor;
    onSave: (input: UserInput) => Promise<void>;
    onClose: () => void;
}): JSX.Element {
    const roles = assignableRoles(actor);
    const teams = assignableTeams(actor);
    const [input, setInput] = useState<UserInput>({
        name: "",
        email: "",
        role: roles[roles.length - 1] ?? "Viewer",
        team: teams[0],
        status: "Invited",
    });
    const [touched, setTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const nameError = touched && !input.name.trim() ? "Need a name" : undefined;
    const emailError = touched && !EMAIL.test(input.email) ? "Need an email address" : undefined;
    const set = (key: keyof UserInput) => (e: { target: { value: string } }) =>
        setInput((i) => ({ ...i, [key]: e.target.value }));

    const submit = async () => {
        setTouched(true);
        if (!input.name.trim() || !EMAIL.test(input.email)) return;
        setSaving(true);
        setError(null);
        try {
            await onSave({ ...input, name: input.name.trim(), email: input.email.trim() });
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            setSaving(false);
        }
    };

    const nameRef = useRef<HTMLInputElement>(null);
    return (
        <Dialog
            open
            onClose={saving ? undefined : onClose}
            fullWidth
            maxWidth="xs"
            slotProps={{ transition: { onEntered: () => nameRef.current?.focus() } }}
        >
            <DialogTitle>New user</DialogTitle>
            <DialogContent>
                <Stack
                    component="form"
                    id="new-user-form"
                    spacing={2}
                    sx={{ pt: 1 }}
                    onSubmit={(e) => {
                        e.preventDefault();
                        void submit();
                    }}
                >
                    <TextField
                        label="Name"
                        value={input.name}
                        onChange={set("name")}
                        error={!!nameError}
                        helperText={nameError}
                        inputRef={nameRef}
                        disabled={saving}
                    />
                    <TextField
                        label="Email"
                        value={input.email}
                        onChange={set("email")}
                        error={!!emailError}
                        helperText={emailError}
                        disabled={saving}
                    />
                    <TextField
                        select
                        label="Role"
                        value={input.role}
                        onChange={set("role")}
                        disabled={saving}
                    >
                        {roles.map((r) => (
                            <MenuItem key={r} value={r}>
                                {r}
                            </MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        select
                        label="Team"
                        value={input.team}
                        onChange={set("team")}
                        disabled={saving}
                    >
                        {teams.map((t) => (
                            <MenuItem key={t} value={t}>
                                {t}
                            </MenuItem>
                        ))}
                    </TextField>
                    {error && <Alert severity="error">{\`Create failed: \${error}\`}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={saving}>
                    Cancel
                </Button>
                <Button type="submit" form="new-user-form" variant="contained" loading={saving}>
                    Create
                </Button>
            </DialogActions>
        </Dialog>
    );
}
`;export{e as default};