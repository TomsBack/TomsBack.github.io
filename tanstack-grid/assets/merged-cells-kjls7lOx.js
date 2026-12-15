var e=`# Merged cells

Cells can span several columns, several rows, or a block of both, as in a timetable or an invoice.

\`\`\`tsx
// Equal values next to each other in a column merge into one tall cell.
<Grid data={rows} columns={columns} rowSpanning />

// A cell covers the columns to its right.
textColumn("item", { meta: { colSpan: ({ row }) => (row.isTotal ? 4 : 1) } });

// Explicit merges by row id and column id, as a spreadsheet keeps them.
<Grid data={rows} columns={columns} mergedCells={[{ id: "7", field: "note", rowSpan: 3, colSpan: 2 }]} />

// Or decide per cell.
<Grid data={rows} columns={columns} getCellMerge={({ id, field }) => merges.get(\`\${id}:\${field}\`)} />
\`\`\`

The names follow MUI X: \`rowSpanning\` and \`colSpan\`. The merge code loads with the first grid that uses one of these props. Grids without them load nothing.

## Ways to merge

| Prop or meta field        | What it does                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| \`rowSpanning\`             | Merges equal values in consecutive rows of each column. Blank values never merge               |
| \`meta.rowSpanning: false\` | Keeps a column's cells apart under \`rowSpanning\`                                               |
| \`meta.rowSpanValueGetter\` | The value cells compare to merge, as \`(value, row) => key\`                                     |
| \`meta.colSpan\`            | Columns a cell covers, itself included: a number, or a function of \`{ row, id, field, value }\` |
| \`mergedCells\`             | A list of \`{ id, field, rowSpan, colSpan }\`: the top left cell by row id and column id         |
| \`getCellMerge\`            | A function of \`{ row, id, field, value }\` that returns \`{ rowSpan, colSpan }\` or nothing       |

When two merges claim the same cell, \`mergedCells\` wins over \`getCellMerge\`, and both win over \`rowSpanning\`. A merge from a column to the left wins over the cells it covers.

\`getCellMerge\` runs once per cell of a column when the rows change, so pass a stable function (\`useCallback\`). A new function or a new \`mergedCells\` array computes the merges again.

## Limits

- A merge stops at the last row, at a group row and where the tree depth changes.
- A merge never crosses a pinned column edge: it stops at the edge.
- Row spans need fixed row heights. With \`dynamicRowHeight\`, column spans still work and row spans are off.
- Pinned rows take column spans only.
- With a data source, merges cover the loaded rows. A merge stops where the loaded rows stop.

## Sorting, filtering and scrolling

Merges are computed for the rows as they are shown. A sort or a filter computes them again, so \`rowSpanning\` merges the new neighbors. \`mergedCells\` keeps each merge on its top left row, and its \`rowSpan\` counts the rows shown below that row.

A tall cell that starts above the rendered rows still draws: its row renders too, off screen. A column span that starts left of the rendered columns draws across them. In a cell 20 rows tall or taller, the content stays at the top of the view while the cell scrolls by.

Merges are computed once per row model and column layout, and only for the columns on screen. Scrolling computes nothing new. A change to the merges renders again only the cells whose merge changed.

## Keys, selection and screen readers

- A merged cell is one stop for the arrow keys. Arrow keys leave it from its far edge and land on the top left cell of the next merge.
- A click on a tall cell selects its top row.
- With \`cellSelection\`, a range grows to cover every merge it cuts, as in a spreadsheet.
- Merged cells carry \`aria-rowspan\` and \`aria-colspan\`. Covered cells are hidden from screen readers.

## Copy and export

- Ctrl+C copies the value of a merge once, in its top left cell. The other cells of the merge copy as blanks, as in a spreadsheet.
- Excel export writes each merge as a merged cell. The covered cells keep their own values, so an unmerge in Excel shows them again.
- CSV and PDF write every cell's own value.
- Exports that read a data source write no merges.
`;export{e as default};