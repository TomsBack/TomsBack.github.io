var e=`# Pivoting

A pivot turns rows into a summary table: groups down the side, field values across the top.

## Turn it on

Set a \`pivotModel\` and switch \`pivotActive\` on. Switching it off shows the rows again, with their sorting, filters and scroll position.

\`\`\`tsx
<Grid
    data={sales}
    columns={columns}
    pivotActive={pivot}
    initialPivotModel={{
        rows: ["region", "product"],
        columns: ["date-year"],
        values: [
            { field: "amount", aggFunc: "sum" },
            { field: "amount", aggFunc: "percentOfTotal", displayName: "Share" },
        ],
    }}
/>
\`\`\`

- \`rows\`: fields whose values become groups down the side. Groups open and close like grouped rows.
- \`columns\`: fields whose values become columns. Each level is a row of header groups, sorted like the field sorts.
- \`values\`: the numbers in each cell. One column per value under each column key.
- \`pivotModel\` and \`onPivotModelChange\` make the model controlled. \`pivotActive\` and \`initialPivotActive\` work the same way.

## Aggregations

| \`aggFunc\`         | Cell shows                                                                |
| ----------------- | ------------------------------------------------------------------------- |
| \`sum\`             | Sum of the numbers. Blank when the cell has no numbers.                   |
| \`avg\`             | Average of the numbers.                                                   |
| \`count\`           | Number of rows with a value in the field.                                 |
| \`countRows\`       | Number of rows, with or without a value.                                  |
| \`min\`, \`max\`      | Smallest or largest value. On a date column, the earliest or latest date. |
| \`countDistinct\`   | Number of different values.                                               |
| \`percentOfTotal\`  | The cell's sum as a share of the grand total.                             |
| \`percentOfRow\`    | The cell's sum as a share of its row's total.                             |
| \`percentOfColumn\` | The cell's sum as a share of its column's total.                          |

Your own aggregations go in \`pivotAggregationFunctions\`. Each one gets the cell's values and returns a number or null:

\`\`\`tsx
<Grid pivotAggregationFunctions={{ median }} ... />
\`\`\`

Custom aggregations work with \`data\` only. Data sources compute the built-in ones.

## Dates

A date field pivots by part of the date. Add the part to the field name:

| Field          | Groups by                      |
| -------------- | ------------------------------ |
| \`date-year\`    | Year                           |
| \`date-quarter\` | Quarter of the year (Q1 to Q4) |
| \`date-month\`   | Month of the year              |
| \`date-day\`     | Day                            |

Dates group in the browser's time zone. Rows with no value form a "(Blank)" group, shown last.

## Totals

\`pivotTotals\` picks which totals show. All are on by default.

\`\`\`tsx
<Grid pivotTotals={{ rows: true, columns: false, grand: true }} ... />
\`\`\`

- \`rows\`: group rows show the total of their children.
- \`columns\`: a total column after each column group, when there are two or more column fields.
- \`grand\`: a "Grand total" row pinned at the bottom and a "Grand total" column at the end.

Total rows are bold.

## Many columns

A pivot shows up to 1,000 column keys. The rest fold into one "Other" column, and the keys with the most rows stay. \`pivotColumnLimit\` changes the cap. Set it to \`Infinity\` for no cap. Wide pivots scroll smoothly either way: only the columns on screen render.

## Sorting and filtering

- Click a value column's header to sort groups by that value. Groups sort within their parent. The grand total stays at the bottom.
- Filters and the quick filter apply before pivoting. Set them on the rows, then switch the pivot on.

## Data sources

Columnar and IndexedDB sources pivot in their workers. A bar shows progress. An IndexedDB pool splits the rows across its workers. 10,000,000 rows take about 0.35 s in a pool and about 1 s in a columnar worker.

A server source pivots when you give it \`getPivot\`. The grid asks for one record per combination of row and column keys, like a SQL \`GROUP BY\`:

\`\`\`ts
createServerDataSource({
    getRows,
    getPivot: async ({ query, pivot }, { signal }) => {
        // pivot.rows, pivot.columns: fields (with a date bucket) to group by.
        // pivot.values: fields to total. query: the grid's filters.
        const res = await fetch("/api/pivot", {
            method: "POST",
            body: JSON.stringify({ query, pivot }),
            signal,
        });
        return (await res.json()).records;
    },
});
\`\`\`

Each record has \`rowKeys\`, \`columnKeys\`, \`rows\` (the row count) and per value \`{ sum, count, min, max }\`, or \`distinct\` (the values) for \`countDistinct\`. Without \`getPivot\`, a source with a \`url\` asks \`url?pivot=...\` and reads \`{ records }\`.

Any other source can implement \`pivot(request)\` and return cells built with \`pivotCellsFromRecords\`.

## Live updates

\`apiRef.updateRows\` updates a pivot over \`data\`. When the changed rows keep their groups and every value is a sum, average, count or percent, only their cells change. Otherwise the pivot runs again.

## Export, copy and state

- CSV, Excel and PDF export the pivot as shown: header groups, open groups indented, totals bold in Excel and PDF.
- Ctrl+C copies pivot cells.
- \`pivotModel\` and \`pivotActive\` are saved with \`persistence\` and returned by \`apiRef.exportState()\`.

## Reading the result

\`apiRef.getPivotResult()\` returns the pivot for charts and custom views, or null when the pivot is off:

\`\`\`ts
const result = apiRef.current.getPivotResult();
result.columns; // every value column: path, value index, header
result.cell(["North"], [2024], 0); // North, 2024, first value
result.cell([], [], 0); // grand total
\`\`\`

\`getPivotModel()\` and \`setPivotModel(model)\` read and set the model.

## Speed

| Rows       | Where           | Pivot (2 row fields, 1 column field of 20, 2 values)           |
| ---------- | --------------- | -------------------------------------------------------------- |
| 1,000,000  | \`data\`          | about 0.5 s the first time, 0.1 to 0.15 s after a model change |
| 10,000,000 | IndexedDB pool  | about 0.35 s                                                   |
| 10,000,000 | columnar worker | about 1 s                                                      |

Opening a group takes under 30 ms. Switching the pivot off and on with unchanged rows and model does not compute again. A changed model reads only the fields it adds.

The first pivot of 1,000,000 rows is faster in two cases:

- While the Pivot tab is open and the pivot is off, the grid reads the model's fields in idle time. Switching the pivot on then takes about 0.2 to 0.35 s.
- When a field's column is sorted, the pivot groups by the sort's ranks instead of comparing every value again. This takes about 0.3 s.
`;export{e as default};