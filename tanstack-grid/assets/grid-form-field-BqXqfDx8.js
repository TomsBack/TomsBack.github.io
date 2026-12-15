var e=`import { Alert, Box, Button, Link, Snackbar, Stack, TextField, Typography } from "@mui/material";
import { type JSX, useCallback, useMemo, useRef, useState } from "react";

import {
    booleanColumn,
    numberColumn,
    textColumn,
    useGridApiRef,
    type GridColumnDef,
} from "../../../index";
import {
    type ClientForm,
    type Contact,
    FIELD_LABELS,
    type FieldName,
    type GridFieldName,
    INITIAL_FORM,
    type Issue,
    type LineItem,
    newId,
    PRICES,
    PRODUCTS,
    ROLES,
    type Tag,
    validate,
} from "./formModel";
import { GridField } from "./gridField";

const wholeNumber = (value: unknown) =>
    value === null || (Number.isInteger(value) && (value as number) >= 1) ? null : "Need 1 or more";
const notNegative = (value: unknown) =>
    value === null || (value as number) >= 0 ? null : "Need 0 or more";

const CONTACT_COLUMNS: GridColumnDef<Contact>[] = [
    textColumn<Contact>("name", { size: 150, meta: { editable: true } }),
    textColumn<Contact>("role", {
        size: 110,
        meta: { editable: true, editor: "select", editorOptions: ROLES },
    }),
    textColumn<Contact>("email", { size: 220, meta: { editable: true } }),
    textColumn<Contact>("phone", { size: 130, meta: { editable: true } }),
    booleanColumn<Contact>("primary", { size: 90, meta: { editable: true } }),
];
const CONTACT_FIELDS = ["name", "role", "email", "phone", "primary"] as const;

const money = { style: "currency", currency: "USD" } as const;
const LINE_COLUMNS: GridColumnDef<LineItem>[] = [
    textColumn<LineItem>("product", {
        size: 170,
        meta: { editable: true, editor: "select", editorOptions: PRODUCTS },
    }),
    numberColumn<LineItem>("qty", {
        header: "Quantity",
        size: 100,
        meta: { editable: true, validate: wholeNumber },
    }),
    numberColumn<LineItem>("price", {
        header: "Unit price",
        size: 110,
        format: money,
        meta: { editable: true, validate: notNegative },
    }),
    numberColumn<LineItem>((l) => (l.qty ?? 0) * (l.price ?? 0), {
        id: "total",
        header: "Line total",
        size: 120,
        format: money,
    }),
];
const LINE_FIELDS = ["product", "qty", "price"] as const;

const TAG_COLUMNS: GridColumnDef<Tag>[] = [
    textColumn<Tag>("tag", { size: 240, meta: { editable: true } }),
];
const TAG_FIELDS = ["tag"] as const;

const COLUMN_TITLES: Record<string, string> = {
    name: "Name",
    role: "Role",
    email: "Email",
    phone: "Phone",
    primary: "Primary",
    product: "Product",
    qty: "Quantity",
    price: "Unit price",
    tag: "Tag",
};

const newContact = (): Contact => ({
    id: newId("c"),
    name: "",
    role: "Buyer",
    email: "",
    phone: "",
    primary: false,
});
const newLine = (): LineItem => ({ id: newId("l"), product: "", qty: 1, price: null });
const newTag = (): Tag => ({ id: newId("t"), tag: "" });

/** Where a problem sits, for the summary: the field, then the row and column. */
const issuePlace = (issue: Issue, form: ClientForm): string => {
    const label = FIELD_LABELS[issue.field];
    if (!issue.rowId) return label;
    const rows = form[issue.field as GridFieldName] as readonly { id: string }[];
    const row = rows.findIndex((r) => r.id === issue.rowId) + 1;
    return \`\${label}, row \${row}, \${COLUMN_TITLES[issue.column ?? ""] ?? issue.column}\`;
};

type Touched = Partial<Record<FieldName, true>>;

export default function GridFormFieldDemo(): JSX.Element {
    const [saved, setSaved] = useState<ClientForm>(INITIAL_FORM);
    const [form, setForm] = useState<ClientForm>(INITIAL_FORM);
    const [touched, setTouched] = useState<Touched>({});
    const [checked, setChecked] = useState(false);
    const [savedNote, setSavedNote] = useState<string | null>(null);
    const contactsApi = useGridApiRef<Contact>();
    const linesApi = useGridApiRef<LineItem>();
    const tagsApi = useGridApiRef<Tag>();
    const nameRef = useRef<HTMLInputElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);
    const addContactRef = useRef<HTMLButtonElement>(null);
    const addLineRef = useRef<HTMLButtonElement>(null);
    const addTagRef = useRef<HTMLButtonElement>(null);

    const issues = useMemo(() => validate(form), [form]);
    const byField = useMemo(() => {
        const map: Record<FieldName, Issue[]> = {
            name: [],
            email: [],
            contacts: [],
            lines: [],
            tags: [],
        };
        for (const issue of issues) map[issue.field].push(issue);
        return map;
    }, [issues]);
    const dirty = form !== saved;
    const shown = (field: FieldName) => checked || !!touched[field];
    const shownIssues = issues.filter((i) => shown(i.field));

    const touch = useCallback(
        (field: FieldName) => setTouched((t) => (t[field] ? t : { ...t, [field]: true })),
        [],
    );
    const setContacts = useCallback(
        (contacts: Contact[]) => setForm((f) => ({ ...f, contacts })),
        [],
    );
    // A product picked on a line without a price brings its list price.
    const setLines = useCallback(
        (lines: LineItem[]) =>
            setForm((f) => ({
                ...f,
                lines: lines.map((l) =>
                    l.price === null && PRICES[l.product] !== undefined
                        ? { ...l, price: PRICES[l.product] }
                        : l,
                ),
            })),
        [],
    );
    const setTags = useCallback((tags: Tag[]) => setForm((f) => ({ ...f, tags })), []);

    const focusIssue = (issue: Issue) => {
        if (issue.field === "name") return nameRef.current?.focus();
        if (issue.field === "email") return emailRef.current?.focus();
        const api = { contacts: contactsApi, lines: linesApi, tags: tagsApi }[issue.field].current;
        if (issue.rowId && issue.column) api?.setCellFocus(issue.rowId, issue.column);
        else
            ({ contacts: addContactRef, lines: addLineRef, tags: addTagRef })[
                issue.field
            ].current?.focus();
    };

    const check = () => {
        setChecked(true);
        if (issues.length > 0) focusIssue(issues[0]);
    };
    const reset = () => {
        setForm(saved);
        setTouched({});
        setChecked(false);
        for (const api of [contactsApi, linesApi, tagsApi]) api.current?.clearHistory();
    };
    const save = () => {
        setSaved(form);
        setTouched({});
        setChecked(false);
        for (const api of [contactsApi, linesApi, tagsApi]) api.current?.clearHistory();
        setSavedNote(
            \`Saved: \${form.contacts.length} contacts, \${form.lines.length} lines, \${form.tags.length} tags\`,
        );
    };

    const textField = (field: "name" | "email", ref: typeof nameRef) => {
        const error = shown(field) ? byField[field][0]?.message : undefined;
        return (
            <TextField
                label={FIELD_LABELS[field]}
                size="small"
                value={form[field]}
                inputRef={ref}
                onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))}
                onBlur={() => touch(field)}
                error={!!error}
                helperText={error ?? " "}
                sx={{ minWidth: 280 }}
            />
        );
    };

    return (
        <Box sx={{ maxWidth: 1000 }}>
            <Stack direction="row" useFlexGap sx={{ gap: 2, flexWrap: "wrap", mb: 1 }}>
                {textField("name", nameRef)}
                {textField("email", emailRef)}
            </Stack>
            <GridField<Contact>
                label={FIELD_LABELS.contacts}
                value={form.contacts}
                onChange={setContacts}
                initial={saved.contacts}
                columns={CONTACT_COLUMNS}
                fields={CONTACT_FIELDS}
                issues={byField.contacts}
                showIssues={shown("contacts")}
                touched={!!touched.contacts}
                onBlur={() => touch("contacts")}
                newRow={newContact}
                firstField="name"
                addLabel="Add contact"
                removeLabel="Remove contact"
                apiRef={contactsApi}
                addRef={addContactRef}
            />
            <GridField<LineItem>
                label={FIELD_LABELS.lines}
                value={form.lines}
                onChange={setLines}
                initial={saved.lines}
                columns={LINE_COLUMNS}
                fields={LINE_FIELDS}
                issues={byField.lines}
                showIssues={shown("lines")}
                touched={!!touched.lines}
                onBlur={() => touch("lines")}
                newRow={newLine}
                firstField="product"
                addLabel="Add line"
                removeLabel="Remove line"
                apiRef={linesApi}
                addRef={addLineRef}
            />
            <GridField<Tag>
                label={FIELD_LABELS.tags}
                value={form.tags}
                onChange={setTags}
                initial={saved.tags}
                columns={TAG_COLUMNS}
                fields={TAG_FIELDS}
                issues={byField.tags}
                showIssues={shown("tags")}
                touched={!!touched.tags}
                onBlur={() => touch("tags")}
                newRow={newTag}
                firstField="tag"
                addLabel="Add tag"
                removeLabel="Remove tag"
                apiRef={tagsApi}
                addRef={addTagRef}
            />
            <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: "center", mb: 2 }}>
                <Button variant="contained" disabled={!dirty || issues.length > 0} onClick={save}>
                    Save
                </Button>
                <Button variant="outlined" onClick={check}>
                    Check
                </Button>
                <Button disabled={!dirty} onClick={reset}>
                    Reset
                </Button>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    component="output"
                    aria-label="State"
                >
                    {issues.length > 0
                        ? \`\${issues.length} \${issues.length === 1 ? "problem" : "problems"}\`
                        : dirty
                          ? "Ready to save"
                          : "No changes"}
                </Typography>
            </Stack>
            {/* Below the buttons: appearing on blur, it never moves them under a press. */}
            {shownIssues.length > 0 && (
                <Alert severity="error" aria-label="Problems">
                    <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                        {shownIssues.length === 1 ? "1 problem" : \`\${shownIssues.length} problems\`}
                    </Typography>
                    <Box component="ul" sx={{ m: 0, pl: 2, display: "grid", gap: 0.25 }}>
                        {shownIssues.map((issue, i) => (
                            <li key={i}>
                                <Link
                                    component="button"
                                    type="button"
                                    variant="body2"
                                    onClick={() => focusIssue(issue)}
                                >
                                    {issuePlace(issue, form)}
                                </Link>
                                : {issue.message}
                            </li>
                        ))}
                    </Box>
                </Alert>
            )}
            <Snackbar
                open={!!savedNote}
                autoHideDuration={4000}
                onClose={() => setSavedNote(null)}
                message={savedNote}
            />
        </Box>
    );
}
`;export{e as default};