var e=`export const meta = {
    id: "saved-views",
    title: "Saved views",
    description:
        "A CRM whose grids keep each user's layout within one storage budget. Sort or hide columns and save a view, switch user, press Update app to rename Company and remove Fax, or open a second tab and sort there.",
    section: "Apps",
    order: 7.5,
    category: "Import, export and state",
    highlights: [
        "Sort by City and save it as a view",
        "Switch to Ben and back",
        "Sort by Fax, then press Update app",
        "Open another tab and sort there",
    ],
    docs: [
        "persistence#the-storage-budget",
        "persistence#new-versions",
        "persistence#other-tabs",
        "persistence#saved-views-elsewhere",
    ],
    features: [
        "Persistence",
        "Saved views",
        "Per-user state",
        "Storage budget",
        "App versions",
        "Restore report",
        "Tab sync",
    ],
    keywords: [
        "persistence",
        "onStateRestore",
        "migrate",
        "version",
        "syncTabs",
        "getGridPersistenceUsage",
        "clearGridPersistence",
        "serializeGridState",
        "restoreState",
        "CRM",
    ],
} as const;
`;export{e as default};