var e=`export const meta = {
    id: "source-compare",
    title: "IndexedDB vs OPFS vs SQLite",
    description:
        "The same 1,000,000 people in three stored sources, timed side by side. Watch the load, sort, filter, group and search times fill in, then press Reopen or pick another size.",
    section: "Big data",
    order: 4.6,
    category: "Big data",
    highlights: [
        "Compare load and sort times",
        "Press Reopen to time a cold open",
        "Switch to 10M rows",
    ],
    docs: [
        "data-source#which-source",
        "data-source#sqlite-data-source",
        "data-source#opfs-data-source",
    ],
    features: ["1,000,000 rows", "IndexedDB", "OPFS", "SQLite", "Timings", "Storage size"],
    keywords: [
        "createIdbDataSource",
        "createOpfsDataSource",
        "createSqliteDataSource",
        "benchmark",
        "compare",
    ],
} as const;
`;export{e as default};