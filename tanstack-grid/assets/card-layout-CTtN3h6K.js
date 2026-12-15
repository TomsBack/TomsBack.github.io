var e=`import { Box } from "@mui/material";
import { useState, type JSX } from "react";

import {
    dateColumn,
    Grid,
    numberColumn,
    textColumn,
    type GridCardLayout,
    type GridColumnDef,
    type GridRow,
} from "../../../index";
import { Choices, ControlBar } from "../../shell/controls";
import { makeContacts, STAGES, type Contact } from "../../data/d3-contacts";

const columns: GridColumnDef<Contact>[] = [
    textColumn<Contact>("name", { size: 170, meta: { editable: true } }),
    textColumn<Contact>("company", { size: 140 }),
    textColumn<Contact>("stage", {
        size: 120,
        meta: { editable: true, editorOptions: STAGES },
    }),
    textColumn<Contact>("owner", { size: 110 }),
    numberColumn<Contact>("value", {
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
        meta: { editable: true },
    }),
    dateColumn<Contact>("lastContact", {
        header: "Last contact",
        format: { dateStyle: "medium", timeZone: "UTC" },
    }),
    textColumn<Contact>("email", { size: 240 }),
    numberColumn<Contact>("id", { header: "ID", size: 90, format: { useGrouping: false } }),
];

const LAYOUTS = [
    { value: "phone", label: "Phone" },
    { value: "auto", label: "Auto" },
    { value: "table", label: "Table" },
] as const;
type Layout = (typeof LAYOUTS)[number]["value"];

const SIZES = [
    { value: 1000, label: "1,000" },
    { value: 1_000_000, label: "1,000,000" },
] as const;

const CARD_FIELDS = {
    title: "name",
    subtitle: "company",
    fields: ["stage", "value", "lastContact"],
};
const LAYOUT_OF: Record<Layout, GridCardLayout> = { phone: "always", auto: "auto", table: false };
const contactId = (c: Contact) => String(c.id);
const cardProps = (row: GridRow<Contact>) => ({
    actions: [
        {
            id: "email",
            label: "Email",
            onClick: () => window.open(\`mailto:\${row.original.email}\`),
        },
    ],
});
const detail = (row: GridRow<Contact>) => (
    <Box sx={{ typography: "body2", color: "text.secondary" }}>
        {row.original.owner} owns this contact since {row.original.lastContact.getUTCFullYear()}
    </Box>
);

export default function CardLayoutDemo(): JSX.Element {
    const [layout, setLayout] = useState<Layout>("phone");
    const [data, setData] = useState(() => makeContacts(1000));
    const size = data.length;
    const phone = layout === "phone";

    return (
        <Box>
            <ControlBar>
                <Choices label="Layout" value={layout} options={LAYOUTS} onChange={setLayout} />
                <Choices
                    label="Rows"
                    value={size}
                    options={SIZES}
                    onChange={(next) => setData(makeContacts(next))}
                />
            </ControlBar>
            <Box sx={phone ? { width: 375, maxWidth: "100%", mx: "auto" } : undefined}>
                <Grid
                    // Paging is a build-time feature: a new size builds a new grid.
                    key={size}
                    data={data}
                    columns={columns}
                    getRowId={contactId}
                    cardLayout={LAYOUT_OF[layout]}
                    cardFields={CARD_FIELDS}
                    getCardProps={cardProps}
                    renderDetailPanel={detail}
                    features={{ quickFilter: true, pagination: size < 1_000_000 }}
                    height={size < 1_000_000 ? undefined : 640}
                    initialPageSize={25}
                    onCellEditCommit={({ row, columnId, value }) =>
                        setData((prev) =>
                            prev.map((c) => (c === row ? { ...c, [columnId]: value } : c)),
                        )
                    }
                />
            </Box>
        </Box>
    );
}
`;export{e as default};