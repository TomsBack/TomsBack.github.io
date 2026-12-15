var e=`# Command palette

Ctrl+K opens a searchable list of every action the grid supports.

\`\`\`tsx
<Grid data={rows} columns={columns} features={{ commandPalette: true }} />
\`\`\`

The palette is off by default, so Ctrl+K stays with the app. \`features.commandPalette\` turns it on. Passing \`paletteCommands\`, or a \`GridPaletteProvider\` above the grid, turns it on too.

## Opening and using it

- Press Ctrl+K (Cmd+K on a Mac) while focus is anywhere in the grid, the toolbar included. A cell editor keeps Ctrl+K.
- The toolbar shows a Commands button next to the search field.
- Type to filter. Letters match in order, so \`srt sal\` finds "Sort ascending: Salary". Accents are optional: \`radek\` finds "řádek".
- Up and Down move through the list. Page Up and Page Down move 10 rows. Enter runs the command. Escape or Ctrl+K closes it.
- Focus goes back to the cell that had it. When a command removes that cell (a sort moves its row to another page), focus goes to the cell in the same place.

With an empty query the list shows:

1. Recent: the last 5 commands run, newest first. They are kept in \`localStorage\`. A grid with \`persistence={{ key }}\` keeps its own list; grids without one share the page's list.
2. The focused column's commands, under "Column: Name".
3. The grid's commands, by section.

Per-column commands for other columns show once you type. The list shows the best 100 matches and the count of the rest.

## Built-in commands

Each command shows only when the grid supports it. A command that cannot run now is dimmed, with the reason on the right.

| Section   | Commands                                                                                                                                                    | Shows when                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Go to     | Go to row N                                                                                                                                                 | The query is a number, \`:N\`, \`#N\` or "row N"   |
| View      | Clear sorting, Clear filters, Search rows, Find in grid, Ungroup all, Expand all, Collapse all                                                              | Sorting, filters, quick filter, find, grouping |
| View      | Show all columns, Choose columns, Autosize all columns, Density, Toggle side panel                                                                          | The column chooser, density button, side panel |
| Selection | Select all rows, Clear selection, Copy cell, Copy selected rows, Copy selected rows with headers                                                            | Always; Select all needs multiple selection    |
| Editing   | Undo, Redo, Edit row, Edit cell                                                                                                                             | The grid has editable columns                  |
| Export    | Export CSV, Export Excel, Export PDF, Export options                                                                                                        | The toolbar shows Export                       |
| Columns   | Go to column, Sort ascending, Sort descending, Clear sort, Filter, Group by, Ungroup, Pin left, Pin right, Unpin, Hide column, Show column, Autosize column | Per column, as the column allows               |

"Search rows: text" runs the quick filter with the typed text, when the grid has \`features.quickFilter\`.

"Go to row" counts rows in their shown order, across pages. A paged grid turns to the row's page. A data source with an unknown total takes any number.

## Commands of your own

\`\`\`tsx
const paletteCommands: GridPaletteCommand[] = [
    {
        id: "dark",
        label: "Dark theme",
        keywords: ["mode", "color"],
        icon: <DarkModeIcon fontSize="small" />,
        section: "Theme",
        run: () => setDark(true),
    },
    { id: "open-view", label: "Open saved view", disabled: "No saved views", run: () => {} },
];

<Grid data={rows} columns={columns} paletteCommands={paletteCommands} />;
\`\`\`

| Field      | Meaning                                                                        |
| ---------- | ------------------------------------------------------------------------------ |
| \`id\`       | Unique among the commands. Recent commands are kept by it                      |
| \`label\`    | The text in the list, matched by the query                                     |
| \`keywords\` | More words that find it. They rank below label matches and are not highlighted |
| \`shortcut\` | Text shown on the right, such as "Ctrl+D". Handling the key is up to the app   |
| \`icon\`     | Any node, shown at the left                                                    |
| \`section\`  | The group it shows under. Default "App"                                        |
| \`disabled\` | \`true\` dims it. A string dims it and shows the string as the reason            |
| \`run\`      | Runs after the palette closed and focus is back in the grid                    |

The commands are read when the palette opens, so a new array each render is fine.

### Commands for every grid in an app

An app with its own Ctrl+K list can hand its commands to every grid below a \`GridPaletteProvider\`. Ctrl+K in any of those grids shows the grid's commands and the app's in one list, so the key does the same thing everywhere.

\`\`\`tsx
<GridPaletteProvider commands={appCommands}>
    <Orders />
    <Customers />
</GridPaletteProvider>
\`\`\`

- The grid's own \`paletteCommands\` come first, then the providers' commands, the outer provider first.
- The commands are read when a palette opens: a new array each render re-renders no grid.
- \`features={{ commandPalette: false }}\` keeps one grid out; Ctrl+K stays with the app there.
- The grid's keydown handler calls \`preventDefault()\` when its palette opens, so an app's own Ctrl+K listener can skip \`event.defaultPrevented\`.

Saved views fit here: \`apiRef.current.exportState()\` saves one and \`restoreState(state)\` opens it. The Command palette demo does this.

## Language

Text follows the grid's language pack: \`locale={csCZ}\` shows Czech. The palette's strings are the \`palette*\` keys of \`GridLocaleText\`, and \`localeText\` overrides any of them: \`localeText={{ paletteButton: "Actions" }}\`. Column names come from the column headers. See [localization.md](localization.md).

## Customizing

- \`slots.commandPaletteIcon\` replaces the toolbar button's icon; \`slotProps.commandPaletteIcon\` adds props to it.
- The palette is an MUI \`Dialog\` with the class \`tg-palette\`. Its parts have the classes \`tg-palette-input\`, \`tg-palette-list\`, \`tg-palette-section\`, \`tg-palette-option\`, \`tg-palette-label\`, \`tg-palette-reason\` and \`tg-palette-status\`. Matched letters are \`mark\` elements.

## Screen readers

The field is a \`combobox\` that controls a \`listbox\`. Sections are \`group\`s named by their title. The active row is \`aria-activedescendant\`, so focus stays in the field. A dimmed command has \`aria-disabled\` and its reason as its description. Shortcuts are in \`aria-keyshortcuts\`.

## Cost

The first render holds only the switch and two lazy imports, about 0.2 kB gzip. A grid without the palette loads none of its code. With it on, the toolbar button loads with the toolbar, and the palette (7.4 kB gzip, 1.3 kB for its key listener) loads the first time focus enters the grid.
`;export{e as default};