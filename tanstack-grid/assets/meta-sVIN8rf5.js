var e=`export const meta = {
    id: "auto-columnar",
    title: "Automatic columnar engine",
    description:
        "Plain rows that move to worker sorting past 200,000. Add rows, then time a sort, filter and group on each engine.",
    section: "Big data",
    order: 1.5,
    category: "Big data",
    highlights: [
        "Add rows past 200,000",
        "Time a sort on each engine",
        "Filter and group, then compare",
    ],
    docs: ["data-source#columnar-engine-for-data"],
    features: ["Columnar engine", "Threshold", "Engine state", "Worker sort", "Fallback"],
} as const;
`;export{e as default};