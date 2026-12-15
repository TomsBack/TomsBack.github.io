var e=`# Card layout

Rows show as cards on narrow screens, such as phones.

\`\`\`tsx
<Grid
    data={contacts}
    columns={columns}
    cardLayout="auto"
    cardFields={{ title: "name", subtitle: "company", fields: ["stage", "value"] }}
/>
\`\`\`

## When cards show

\`cardLayout\` is off by default.

| Value            | Cards show                                  |
| ---------------- | ------------------------------------------- |
| \`"auto"\`         | while the grid is 600 px wide or less       |
| a number         | while the grid is that many px wide or less |
| \`"always"\`       | at any width                                |
| \`false\` or unset | never                                       |

The grid watches its own width, not the window. A grid in a narrow side column gets cards on a wide screen too. The card code loads the first time cards are needed. Until it arrives, a grid narrow enough for cards shows its loading state, so the table never flashes; a wider grid shows the table at once. Server-rendered markup holds the table, and the cards take over after hydration. Grids without \`cardLayout\` load no card code.

## What a card shows

- A title: the \`cardFields.title\` column, else the first visible column.
- A subtitle: the \`cardFields.subtitle\` column, if set.
- A picture: the \`cardFields.media\` column, shown at the card's start through its \`cell\` renderer. That column is not repeated as a field.
- Key fields as label and value lines: the \`cardFields.fields\` columns, else the next visible columns. \`cardFields.maxFields\` caps them. The default is 4.
- A selection checkbox, when the grid has a selection column.
- A menu button with Details, Edit, Select and the actions you add.

Values show as they do in the table, through each column's \`cell\` renderer and format. Hidden columns stay hidden, and column order applies. \`cardFields\` is read by value, so an inline object is fine.

Tapping a card opens a full-screen view of every visible field. Your \`renderDetailPanel\` content shows below the fields. Tree rows keep their expand button on the card. Detail panel rows open in the full view instead. A panel opened from state, such as \`detailPanelExpandedRowIds\` or a row your app opens from a link, opens its card's full view, and closing the view closes the panel.

## Sorting, filtering and search

A bar above the cards holds a Sort by menu, a direction button and a select-all box. Filters, quick search and filter chips work as in the table. The toolbar buttons collapse into one menu button, and the paginator drops its page-size menu.

## Editing

Editable columns (\`meta: { editable: true }\`) get an Edit item in the card menu and an Edit button in the full view. The form shows one field per editable column, with each column's \`validate\`. Save goes through the same save path as cell edits: \`onCellEditCommit\`, optimistic saves, rollback, and undo with Ctrl+Z. A data source needs \`getRowId\` for edits, as in the table.

## Keys and screen readers

The grid stays one tab stop. Focus moves between cards, never into them.

| Key                  | Action                                       |
| -------------------- | -------------------------------------------- |
| Arrow Down, Arrow Up | Next or previous card                        |
| Page Down, Page Up   | One screen of cards                          |
| Home, End            | First or last card                           |
| Space                | Select or deselect the card                  |
| Enter                | Open the full view, or open or close a group |
| F2                   | Open the edit form                           |
| Ctrl+A               | Select every row (in-memory grids)           |
| Escape               | Clear the selection                          |

The cards are a list named after the grid's \`aria-label\` (default "Rows"). Each card is a list item named by its title. It carries its position and the total count (\`aria-posinset\`, \`aria-setsize\`), so the count is right while only a few cards render.

## Many rows

Cards are virtualized like rows. Only the cards on screen and three above and below them render. A million cards scroll with no long tasks. Card height is fixed per grid, from the number of fields and whether a subtitle shows. \`cardFields.height\` sets it in px instead, 8 px gap included. Use it when a picture is taller than the text.

Long lists cap their scroll height at 8,000,000 px. Wheel, touch and keys then move by real pixels, card by card. Dragging the scrollbar jumps in proportion, so its ends reach the first and last cards.

Windowed data sources load the cards on screen as they scroll in. Cards not loaded yet show as "Loading".

## Pull to refresh

With a \`dataSource\`, a pull down at the top of the list calls the source's refresh. The cards keep their place. "Refreshing" shows until the source has fetched again, for at most 1.5 s.

## Customizing

\`getCardProps(row)\` returns a class, a style, a title, a subtitle and menu actions for one row. Keep the function stable.

\`\`\`tsx
<Grid
    getCardProps={(row) => ({
        className: row.original.overdue ? "overdue" : undefined,
        actions: [{ id: "call", label: "Call", onClick: (r) => call(r.original.phone) }],
    })}
/>
\`\`\`

\`slots.card\` replaces the whole card. It gets \`GridCardProps\`: the row, its index, the shared \`height\`, the rendered \`title\` and \`fields\`, \`selected\`, and the \`onToggleSelected\`, \`onOpen\` and \`onOpenMenu\` callbacks. Render an \`li\` with \`style\` applied, since the list positions cards by it. \`slotProps.card\` adds props to every card.

Card colors come from the grid's theme variables, so light and dark themes and \`palette.grid\` apply.

## Text

Card labels come from the grid's language pack, in the \`cards\` section (\`cardSortBy\`, \`cardMenu\` and the other \`card*\` keys). \`localeText\` overrides any of them. See [localization.md](localization.md).

The \`card-layout\` demo shows 1,000 or 1,000,000 contacts at phone width. The \`server-source\` demo switches to cards below 600 px and refreshes on a pull.
`;export{e as default};