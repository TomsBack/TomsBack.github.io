var e=`export const meta = {
    id: "room-booking",
    title: "Room booking",
    description:
        "Rooms by half hour for one day, bookings as merged cells. A drag across free slots books them and stops at a booking, a drag on a booking moves it, Delete removes it. Hatched slots overlap your own bookings.",
    section: "Apps",
    order: 21,
    features: [
        "Merged cells",
        "Custom drags",
        "Cell under the pointer",
        "Cell events",
        "Conflicts",
        "Range rules",
        "Cell refresh",
    ],
    keywords: [
        "getCellMerge",
        "onCellMouseDown",
        "getCellFromPoint",
        "onCellKeyDown",
        "isCellRangeSelectable",
        "onCellRangeSelectionChange",
        "refreshCells",
        "calendar",
    ],
} as const;
`;export{e as default};