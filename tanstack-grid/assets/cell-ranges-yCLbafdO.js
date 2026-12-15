var e=`# Cell ranges

\`cellSelection\` turns the body into a spreadsheet: select blocks of cells, copy them, clear them, paste into them and fill them with a series.

\`\`\`tsx
<Grid data={rows} columns={columns} cellSelection />
<Grid
    data={rows}
    columns={columns}
    cellSelection={{ fillHandle: false }}
    statusBar={{ panels: [{ panel: "aggregation" }] }}
    cellSelectionModel={ranges}
    onCellSelectionModelChange={setRanges}
/>
\`\`\`

The option object is read by value, so an inline object is fine. With \`cellSelection\` on, a press on a cell selects cells instead of rows. Rows are still selected with their checkboxes and with Space. \`onRowClick\` still runs for every press.

## Selecting

| Action                                    | Result                                                       |
| ----------------------------------------- | ------------------------------------------------------------ |
| Drag across cells                         | Selects the rectangle, scrolling at the grid's edges         |
| Shift+click                               | Grows the last range to the cell                             |
| Ctrl+click, Cmd+click                     | Adds a range                                                 |
| Shift+Arrow, Shift+PageUp, Shift+PageDown | Grows the last range by a cell or a page                     |
| Ctrl+Shift+Arrow                          | Grows the last range to the first or last row or column      |
| Shift+Home, Shift+End                     | Grows the last range to the first or last column             |
| Ctrl+Shift+Home, Ctrl+Shift+End           | Grows the last range to the first or last cell               |
| Ctrl+Space                                | Selects the focused cell's column                            |
| Ctrl+click on a column header             | Selects the column. With Shift, from the last range's column |
| Shift+Space                               | Selects the focused row's cells                              |
| Press beside a row's checkbox             | Selects the row's cells. A drag there selects more rows      |
| Escape                                    | Clears the ranges                                            |
| Arrow keys                                | Clears the ranges and moves the focus                        |

The focused cell stays where the range started while Shift+keys grow it. A range shows as one box over its cells, also across pinned columns and through virtualized rows and columns. Cells do not render again while a range changes.

Ranges cover the body rows by position, like a spreadsheet: after a sort or filter, a range covers the cells now at those positions. Pinned rows are never part of a range. A range whose corner column is hidden is dropped from view until the column shows again.

## Copy, Delete and paste

| Key    | Result                                                                           |
| ------ | -------------------------------------------------------------------------------- |
| Ctrl+C | Copies the last range as tab-separated text. Ctrl+Shift+C adds a header line     |
| Delete | Empties the editable cells of every range. Checkbox cells keep their value       |
| Ctrl+V | A block whose size divides the range fills it. One copied value fills every cell |
| Ctrl+D | Fills the range down from its first row                                          |

A single selected cell copies and pastes as the grid does without \`cellSelection\`. Copies follow the clipboard caps: 50,000 rows and 4,000,000 cells. Group rows and rows that are not loaded are left out, and the toast says how many rows were copied.

Delete, paste and fills save through the edit path: one undo step each, \`onCellEditCommit\` per cell or one \`dataSource.updateRows\` call. Cells that are not editable keep their value. Values that fail \`validate\` are skipped and the toast names the first error.

## Fill handle

The small square at the last range's bottom-right corner drags the range down, up, right or left. The new cells continue the range's series:

| Source                        | Fill                                   |
| ----------------------------- | -------------------------------------- |
| \`1, 2\`                        | \`3, 4, 5\`                              |
| \`10, 7.5\`                     | \`5, 2.5\`                               |
| One number                    | Copies it                              |
| One date                      | The next days                          |
| Dates a month apart, same day | The same day of the next months        |
| \`Mon\` or \`Monday\`, \`Jan\`      | The next weekdays or months, same case |
| \`Item 1\`, \`Q1, Q3\`, \`A-009\`   | \`Item 2\`, \`Q5\`, \`A-010\`                |
| Anything else                 | Repeats the source                     |

Each column fills on its own. A fill to the right continues each row instead. Fills stop at 50,000 rows. The handle shows only when a column is editable. \`fillHandle: false\` hides it.

## Status bar

The grid's \`statusBar\` prop shows the ranges' totals in its \`aggregation\` panel: Count, Sum, Average, Min and Max of the number cells in the ranges. The bar can also hold row counts and panels of your own: [interaction.md](interaction.md#status-bar).

\`\`\`tsx
<Grid
    data={rows}
    columns={columns}
    cellSelection
    statusBar={{ panels: [{ panel: "aggregation", align: "right" }] }}
/>
\`\`\`

The numbers are exact. Ranges up to 1,000,000 cells compute in the frame after the change (about 10 ms for 1,000,000 cells). Larger ranges compute in slices between frames and show when done.

## Reading the ranges

The selection model is an array of ranges, oldest first. A \`GridCellRange\` is \`{ start, end }\`, each \`{ rowIndex, columnId }\`. \`rowIndex\` is the body position, \`data-row-index\` in the DOM. \`start\` is where the range began. \`end\` is the corner that moves, so it can be above or left of \`start\`.

The model holds ranges, not one entry per cell as MUI X does. A whole column of 10,000,000 rows is one entry.

\`onCellSelectionModelChange(model)\` runs once per gesture. A drag tells it when the mouse button is released. A held Shift+arrow tells it when the key is released. Clicks, Escape and other single keys tell it at once. It never runs for each mouse move.

Pass \`cellSelectionModel\` to control the ranges. The grid shows each new value you pass and does not call \`onCellSelectionModelChange\` for it. Without the prop, the grid keeps the ranges itself.

| \`apiRef\` method                              | What it does                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------- |
| \`getCellSelectionModel()\`                    | The ranges as they are now                                                 |
| \`setCellSelectionModel(model)\`               | Replaces the ranges and calls \`onCellSelectionModelChange\`                 |
| \`selectCellRange(from, to, keepOtherRanges)\` | Selects one range. \`keepOtherRanges: true\` adds it to the others           |
| \`getSelectedCellsAsArray()\`                  | Every selected cell once, as \`{ id, field }\`: the row id and the column id |

\`getSelectedCellsAsArray()\` makes one object per cell, so keep it for small selections. It leaves out group rows and rows that are not loaded.

## Ranges with your own rules

\`isCellRangeSelectable(range)\` checks each range a click, drag, key or fill makes. Return \`true\` to keep it, \`false\` to refuse it, or another range to use instead. A refused change leaves the selection as it was, so a drag stops at the last cell it may reach.

\`onCellRangeSelectionChange(range, { dragging })\` runs after every change the user makes, during a drag too. \`range\` is the last range, or \`null\` when none is left. \`dragging\` is \`false\` once the mouse button is released. Use it to preview what a drag will do.

\`\`\`tsx
<Grid
    cellSelection
    // One row only, and never across a booked slot.
    isCellRangeSelectable={(range) =>
        crossesBooking(range)
            ? false
            : { start: range.start, end: { ...range.end, rowIndex: range.start.rowIndex } }
    }
    onCellRangeSelectionChange={(range, { dragging }) =>
        dragging ? showPreview(range) : openBookingDialog(range)
    }
/>
\`\`\`

Ranges you set yourself, through \`apiRef\` or \`cellSelectionModel\`, skip the check and the event.

To restore the ranges after a reload, add \`"cellSelectionModel"\` to \`persistence.include\`. It is saved once per gesture.
`;export{e as default};