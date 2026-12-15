var e=`export const meta = {
    id: "opfs-10m",
    title: "OPFS 10M",
    description:
        "10,000,000 rows stored as column files in the browser. Reload the page: the rows open again at once. Edit a salary, then press Compact to fold the edits into the files and see how long it took.",
    section: "Big data",
    order: 3.2,
    category: "Big data",
    highlights: [
        "Reload: the rows open at once",
        "Edit a salary, then press Compact",
        "Group by a column with footer totals",
    ],
    docs: ["data-source#opfs-data-source", "data-source#compaction"],
    features: [
        "10,000,000 rows",
        "OPFS",
        "Column files",
        "Manifest",
        "Compaction",
        "Editing",
        "Grouping",
        "Footer totals",
    ],
    keywords: ["createOpfsDataSource", "setupOpfsWorker", "compact", "stats", "exportFiles"],
} as const;
`;export{e as default};