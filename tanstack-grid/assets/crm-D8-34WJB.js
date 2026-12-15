var e=`import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import { Box, Button } from "@mui/material";
import { useCallback, useMemo, useState, type JSX } from "react";

import {
    actionsColumn,
    dateColumn,
    Grid,
    GridActionsCellItem,
    inSet,
    numberColumn,
    singleSelectColumn,
    textColumn,
    type FilterResult,
    type GridColumnDef,
    type GridState,
    type OnCellEditCommit,
    type PersistenceConfig,
} from "../../../index";
import { makeContact, makeContacts, STAGES, type Contact } from "../../data/d3-contacts";
import { Choices, ControlBar, ValueRow } from "../../shell/controls";
import { seededRandom } from "../../data/d3-random";

/** A contact with a nested field: the phone column writes it through \`valueSetter\`. */
type CrmContact = Contact & { details: { phone: string } };

const withPhone = (c: Contact): CrmContact => ({
    ...c,
    details: { phone: \`420\${String(600_000_000 + c.id * 7_919).slice(0, 9)}\` },
});

const OWNER_NAMES = [
    { value: "Mia", label: "Mia Novak" },
    { value: "Noah", label: "Noah Brandt" },
    { value: "Olga", label: "Olga Petrova" },
    { value: "Pavel", label: "Pavel Dvořák" },
];

/** Digits as "+420 601 234 567". */
const formatPhone = (digits: string) =>
    digits ? \`+\${digits.replace(/(\\d{3})(?=\\d)/g, "$1 ")}\` : "";
const parsePhone = (text: string) => text.replace(/\\D/g, "");
const needsPhone = (value: unknown) =>
    String(value ?? "").length >= 6 ? null : "Need 6 or more digits";

const required = (value: unknown) => (String(value ?? "").trim() === "" ? "Required" : null);
const notNegative = (value: unknown) =>
    typeof value === "number" && value >= 0 ? null : "0 or more";

type ContactChange = (id: string, change: Partial<Contact>) => void;

const makeColumns = (
    update: ContactChange,
    remove: (id: string) => void,
): GridColumnDef<CrmContact>[] => [
    numberColumn<CrmContact>("id", { header: "ID", size: 80 }),
    textColumn<CrmContact>("name", { size: 170, meta: { editable: true, validate: required } }),
    textColumn<CrmContact>("company", {
        size: 130,
        meta: { editable: true, validate: required },
    }),
    textColumn<CrmContact>("email", { size: 240 }),
    textColumn<CrmContact>((c) => c.details.phone, {
        id: "phone",
        size: 160,
        meta: {
            editable: true,
            valueFormatter: formatPhone,
            valueParser: parsePhone,
            valueSetter: (phone: string, row: CrmContact) => ({ ...row, details: { phone } }),
            validate: needsPhone,
        },
    }),
    singleSelectColumn<CrmContact>("stage", {
        size: 120,
        valueOptions: STAGES,
        meta: { editable: true },
    }),
    singleSelectColumn<CrmContact>("owner", {
        size: 140,
        valueOptions: OWNER_NAMES,
        meta: { editable: true },
    }),
    numberColumn<CrmContact>("value", {
        size: 120,
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
        aggregationFn: "sum",
        meta: { editable: true, validate: notNegative, footer: "sum" },
    }),
    dateColumn<CrmContact>("lastContact", { meta: { editable: true } }),
    actionsColumn<CrmContact>({
        getActions: ({ id, row }) => [
            <GridActionsCellItem
                key="delete"
                icon={<DeleteIcon fontSize="small" />}
                label="Delete"
                onClick={() => remove(id)}
            />,
            <GridActionsCellItem
                key="won"
                icon={<EmojiEventsIcon fontSize="small" />}
                label="Mark won"
                showInMenu
                disabled={row.stage === "Won"}
                disabledReason="Already won"
                onClick={() => update(id, { stage: "Won" })}
            />,
            <GridActionsCellItem
                key="lost"
                icon={<ThumbDownIcon fontSize="small" />}
                label="Mark lost"
                showInMenu
                disabled={row.stage === "Lost"}
                disabledReason="Already lost"
                onClick={() => update(id, { stage: "Lost" })}
            />,
        ],
    }),
];

const EDITED: Record<string, string> = {
    name: "Name",
    company: "Company",
    phone: "Phone",
    stage: "Stage",
    owner: "Owner",
    value: "Value",
    lastContact: "Last contact",
};

const STAGE_FILTERS = [
    { value: "all", label: "All" },
    ...STAGES.map((s) => ({ value: s, label: s })),
];
const GROUP_BY = [
    { value: "none", label: "None" },
    { value: "stage", label: "Stage" },
    { value: "owner", label: "Owner" },
] as const;

// Layout and sort persist; the quick filter and grouping are this page's own state.
const PERSISTENCE: PersistenceConfig = {
    key: "tg-demo-crm",
    include: ["sorting", "columnSizing", "columnOrder", "columnVisibility", "columnPinning"],
};
const contactId = (c: CrmContact) => String(c.id);
const HEADER_ACTIONS = { filter: "inline" } as const;
const PAGE_SIZES = [25, 100, 500];
const newContacts = seededRandom(777);

type Filters = GridState["columnFilters"];

/** The button to show pressed: "all" without a stage filter, none for a filter it can't show. */
const quickStage = (filters: Filters): string => {
    const stage = filters.find((f) => f.id === "stage")?.value as FilterResult | undefined;
    if (!stage) return "all";
    return !stage.rules && stage.selected?.size === 1 ? [...stage.selected][0] : "custom";
};

/** Replaces only the stage entry; filters on other columns stay. */
const withStage = (filters: Filters, stage: string): Filters => {
    const others = filters.filter((f) => f.id !== "stage");
    return stage === "all" ? others : [...others, { id: "stage", value: inSet([stage]) }];
};

export default function CrmDemo(): JSX.Element {
    const [contacts, setContacts] = useState(() => makeContacts(500).map(withPhone));
    const [columnFilters, setColumnFilters] = useState<Filters>([]);
    const [grouping, setGrouping] = useState<string[]>([]);
    const [rowSelection, setRowSelection] = useState<GridState["rowSelection"]>({});
    const [lastEdit, setLastEdit] = useState("None");
    // Group rows have their own ids in the selection; only contact ids count.
    const selectedIds = useMemo(() => {
        const ids = new Set(contacts.map(contactId));
        return Object.keys(rowSelection).filter((id) => rowSelection[id] && ids.has(id));
    }, [contacts, rowSelection]);

    // \`newRow\` holds the edit, nested fields written by the column's valueSetter.
    const saveEdit = useCallback<OnCellEditCommit<CrmContact>>(({ rowId, columnId, newRow }) => {
        if (!newRow) return;
        setContacts((all) => all.map((c) => (String(c.id) === rowId ? newRow : c)));
        setLastEdit(\`ID \${rowId}, \${EDITED[columnId] ?? columnId}\`);
    }, []);

    const columns = useMemo(
        () =>
            makeColumns(
                (id, change) => {
                    setContacts((all) =>
                        all.map((c) => (String(c.id) === id ? { ...c, ...change } : c)),
                    );
                    setLastEdit(\`ID \${id}, Stage\`);
                },
                (id) => setContacts((all) => all.filter((c) => String(c.id) !== id)),
            ),
        [],
    );

    const addContact = () =>
        setContacts((all) => {
            const id = all.reduce((max, c) => Math.max(max, c.id), 0) + 1;
            return [
                withPhone({
                    ...makeContact(id, newContacts),
                    name: "New contact",
                    stage: "Lead",
                }),
                ...all,
            ];
        });

    const deleteSelected = () => {
        const doomed = new Set(selectedIds);
        setContacts((all) => all.filter((c) => !doomed.has(String(c.id))));
        setRowSelection({});
    };

    return (
        <Box>
            <ControlBar>
                <Button variant="contained" startIcon={<AddIcon />} onClick={addContact}>
                    Add contact
                </Button>
                <Button
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteIcon />}
                    disabled={selectedIds.length === 0}
                    onClick={deleteSelected}
                >
                    Delete selected
                </Button>
                <Choices
                    label="Stage"
                    value={quickStage(columnFilters)}
                    options={STAGE_FILTERS}
                    onChange={(stage) => setColumnFilters((all) => withStage(all, stage))}
                />
                <Choices
                    label="Group by"
                    value={grouping[0] ?? "none"}
                    options={GROUP_BY}
                    onChange={(g) => setGrouping(g === "none" ? [] : [g])}
                />
            </ControlBar>
            <ControlBar>
                <ValueRow label="Last edit" value={lastEdit} />
            </ControlBar>
            <Grid
                data={contacts}
                columns={columns}
                getRowId={contactId}
                columnFilters={columnFilters}
                onColumnFiltersChange={setColumnFilters}
                grouping={grouping}
                onGroupingChange={setGrouping}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
                onCellEditCommit={saveEdit}
                persistence={PERSISTENCE}
                initialPageSize={25}
                rowsPerPageOptions={PAGE_SIZES}
                headerActions={HEADER_ACTIONS}
                height={520}
            />
        </Box>
    );
}
`;export{e as default};