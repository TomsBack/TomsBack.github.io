var e=`# Spreadsheet editing

\`formulas\` turns the grid into a spreadsheet: cells hold formulas like \`=SUM(B1:B8)\` and show their results. The engine behind it, its functions and its references are in [formulas.md](formulas.md).

\`\`\`tsx
<Grid
    data={rows}
    columns={columns}
    getRowId={(r) => String(r.id)}
    formulas
    cellSelection
    onCellEditCommit={({ rowId, columnId, value }) =>
        setRows((all) => all.map((r) => (String(r.id) === rowId ? { ...r, [columnId]: value } : r)))
    }
/>
\`\`\`

A cell holds a formula when its value is a string that starts with \`=\`. The grid computes it and shows the result. Your data keeps the formula text, so saving and loading it needs nothing extra. The formula code loads the first time a grid turns \`formulas\` on.

## Addresses

Columns are lettered A, B, C in their visible order. Rows are numbered 1, 2, 3 in data order, so \`B3\` is the second visible column of \`data[2]\`. Sorting and filtering change what you see, never what \`B3\` means.

\`rowNumbers={{ order: "data" }}\` adds a column with these row numbers. It is not lettered, so the first data column is still A. Plain \`rowNumbers\` numbers rows as shown instead, which differs from formula rows once the grid is sorted.

Formulas also read fields by name. \`[@price]\` is the same row's \`price\`, and \`[price]\` is the whole column.

## Computed columns

\`meta.formula\` computes every cell of a column from the same formula:

\`\`\`tsx
numberColumn<Row>(() => null, {
    id: "total",
    header: "Total",
    meta: { formula: "=[@units]*[@price]" },
});
\`\`\`

The header shows an fx badge, and the column menu shows the formula. Computed cells cannot be edited.

## Writing formulas

| Action                                   | Result                                                        |
| ---------------------------------------- | ------------------------------------------------------------- |
| Type \`=\` in a cell                       | Starts a formula                                              |
| Click a cell or drag over cells          | Adds its reference at the caret                               |
| Arrow keys after an operator, \`(\` or \`,\` | Pick a cell. Shift+Arrow grows it to a range                  |
| Type a function's first letters          | Lists matching functions. Tab or Enter adds one               |
| F4                                       | Cycles the reference at the caret: \`B2\`, \`$B$2\`, \`B$2\`, \`$B2\` |
| Enter, Tab                               | Saves the formula                                             |
| Escape                                   | Drops the edit                                                |
| Ctrl+\\\`                                  | Shows formulas in the cells instead of their results          |

While you edit, each reference has its own color, and a box in the same color marks the cells it reads. Inside a function call, a hint shows its arguments with the current one in bold.

The formula bar above the grid shows the focused cell's address and formula. Edit there and press Enter to save. Turn it off with \`formulas={{ formulaBar: false }}\`.

Grids with a Czech \`locale\` write \`;\` between arguments and \`,\` for decimals, as Excel does there. Your data always keeps \`,\` between arguments, so a sheet saved in one locale opens in another.

## Errors

A formula that cannot compute shows its error code in the cell. Point at it to see what it means.

| Code      | Meaning                     |
| --------- | --------------------------- |
| \`#DIV/0!\` | Division by zero            |
| \`#N/A\`    | No match                    |
| \`#NAME?\`  | Unknown function or name    |
| \`#NULL!\`  | Ranges without overlap      |
| \`#NUM!\`   | Number out of range         |
| \`#REF!\`   | Reference to a missing cell |
| \`#VALUE!\` | Wrong value type            |
| \`#CYCLE!\` | Circular reference          |
| \`#SPILL!\` | Spill range not empty       |
| \`#CALC!\`  | Empty result                |

## Copy, paste and fill

The fill handle and Ctrl+D move relative references like Excel: \`=B1*2\` filled down becomes \`=B2*2\`. References with \`$\` stay put.

Ctrl+C copies the results, so other apps get values. Pasting that copy back into the grid pastes the formulas with their references moved. Ctrl+Shift+V pastes the results instead. The cell menu has both choices.

## Tracing

Right-click a formula cell and choose Trace precedents to outline the cells it reads. Trace dependents outlines the cells that read the clicked cell. Clear arrows removes the outlines.

## Editing modes and undo

Formulas work in cell, row and grid edit modes. Undo and redo restore a cell's earlier formula or value.

## Data sources

A data source has no copy of the whole sheet to keep formulas in. Typed formulas save their result instead of their text, and \`onCellEditCommit\` gets the value. So the source stores values, and its Excel export has values only. Data-source rows need \`getRowId\` to be edited.

## Sorting, filtering and export

Sorting, filtering, grouping, copy and export read the results, never the formula text. An error reads as its code.

Charts (\`chartsIntegration\`) also read the results. A chart of formula cells or a computed column updates when an edit changes them. The Spreadsheet demo charts the Total column this way.

Excel export writes formulas and computed columns as Excel formulas. Each one keeps its result, so the file shows the same values before Excel recalculates. References point at the exported cells: row 1 is the header and data starts on row 2.

A formula is written as its value instead when Excel could not compute it the same way:

- It reads a column the export leaves out.
- It reads a row the export leaves out, such as a filtered or unselected row.
- It reads a range whose rows the export splits up or reorders, for example after sorting.
- It uses a named range or a function that spills, such as FILTER, SORT, UNIQUE or SEQUENCE.
- The export runs over more than one sheet.

A single cell reference still works in a sorted export. It points at the row's new place. CSV and PDF export write results only.

## Options

| Option                 | Default | Effect                                      |
| ---------------------- | ------- | ------------------------------------------- |
| \`formulaBar\`           | \`true\`  | Shows the formula bar above the grid        |
| \`showFormulas\`         |         | Controls the formula view (Ctrl+\\\`)         |
| \`onShowFormulasChange\` |         | Called when Ctrl+\\\` or the menu switches it |

Try it in the Spreadsheet demo (\`?demo=spreadsheet\`).
`;export{e as default};