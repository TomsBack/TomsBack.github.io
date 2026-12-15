var e=`# Column profiles

\`columnProfiles\` shows how each column's values spread, in a strip under the headers.

\`\`\`tsx
<Grid data={rows} columns={columns} columnProfiles />
<Grid data={rows} columns={columns} columnProfiles={{ bins: 30, topValues: 5 }} />
\`\`\`

## What the strip shows

| Column                   | Strip                                                          |
| ------------------------ | -------------------------------------------------------------- |
| Number and date columns  | A histogram, 20 bins by default (\`bins\`, at most 254)          |
| Text and boolean columns | The most frequent values with bars, 3 by default (\`topValues\`) |
| Every column             | The share of blank cells and the count of distinct values      |

A column's kind comes from its \`meta.filterType\`, which \`numberColumn\`, \`dateColumn\` and \`textColumn\` set. A column without one is read from its first value that is not blank. Booleans show as Yes and No.

Integer columns whose values span fewer numbers than the bins get one bin per value. Blank cells are \`null\`, \`undefined\` and empty text. In a number or date column, a value that does not read as a number or a date also counts as blank.

Distinct counts are exact up to 4,096 values. Past that, the count is an estimate within about 2% and shows as \`≈ 12,345\`.

The tooltip follows the pointer. Over a bar it shows that bin or value with its rows and its share. Elsewhere it shows the rows, the filtered rows, and the min, max and mean of a number or date column.

## Filtering from the strip

| Action                     | Column filter it sets                                      |
| -------------------------- | ---------------------------------------------------------- |
| Click a top value          | \`inSet([value])\`                                           |
| Click Other                | \`notInSet([...top values, null, ""])\`                      |
| Click Blank                | \`inSet([null, ""])\`                                        |
| Click a histogram bar      | That bin's range: at least its start, below its end        |
| Drag across histogram bars | The range from the first bar's start to the last bar's end |
| Click the same bar again   | Clears the column's filter                                 |

Ranges are rules, so the filter dialog opens them on its Condition tab. The last bin includes the column's max. Integer bins of one value use Between.

## Filtered against all rows

While any filter applies, including the quick filter, each strip draws two layers. The pale bars count every row, and the solid bars count the rows that pass. Both use one scale, so a bar shows how much of its bin is left.

## Showing and hiding

Each column menu has Hide profile and Show profile. The state is \`columnProfileVisibility\`, a map of column ids to \`false\` for hidden profiles. Pass it with \`onColumnProfileVisibilityChange\` to control it.

\`\`\`tsx
const [visibility, setVisibility] = useState({ id: false });
<Grid
    columnProfiles
    columnProfileVisibility={visibility}
    onColumnProfileVisibilityChange={setVisibility}
/>;
\`\`\`

## Speed

Only columns on screen are profiled, so a grid with 1,000 columns reads the 10 to 20 it shows. Scrolling sideways profiles the new columns as they appear.

In memory, a column's values are read once per rows array, in slices of at most 8 ms, so the page keeps taking input. Each row then keeps one byte per profiled column, and a filter change only recounts those bytes. At 1,000,000 rows a number column takes about 50 to 120 ms, a text column 20 to 50 ms, and a filter change 7 to 20 ms. Live updates refresh the strip 300 ms after the last change, and the old strip stays until the new one is ready.

The columnar and IndexedDB sources profile in their workers. The all-rows part is kept per column, so a filter change only counts the rows that pass. At 10,000,000 rows in the columnar worker, a number column takes about 250 to 330 ms, a text column about 13 ms, and a filter change 30 to 90 ms.

## Data sources

The grid asks the source's \`profile(columnId, request, options)\` for each column on screen. \`request\` holds \`columnFilters\`, \`quickFilter\` and \`quickFilterColumns\`, and \`options\` holds \`bins\`, \`topValues\`, the column's \`kind\` and a \`signal\`. The answer is a \`GridColumnProfile\`.

\`createColumnarDataSource\` and \`createIdbDataSource\` implement it. Other sources show "No profile" until they implement it. The strip refreshes when the source calls its \`onDataChanged\` listeners.

\`\`\`ts
interface GridColumnProfile {
    kind: "number" | "date" | "category";
    rows: number;
    blanks: number;
    distinct: number;
    distinctApprox?: boolean;
    min?: number; // numbers and dates (epoch ms)
    max?: number;
    mean?: number;
    start?: number; // bin i: [start + i * width, start + (i + 1) * width)
    width?: number;
    counts: number[]; // per bin, or per top value and then Other
    values?: unknown[]; // top values, most rows first
    filtered: { rows: number; blanks: number; counts: number[] } | null;
}
\`\`\`

## Text

The strip's text comes from the grid's \`locale\` pack (\`profile*\` keys, plus \`showProfile\` and \`hideProfile\` in the menu); \`localeText\` overrides any of them.
`;export{e as default};