var e=`# Charts

\`chartsIntegration\` charts the selected cells or the pivot in panels over the grid or under it.

\`\`\`tsx
<Grid data={rows} columns={columns} cellSelection chartsIntegration />
<Grid
    data={rows}
    columns={columns}
    cellSelection
    chartsIntegration={{ dock: "docked", maxPoints: 500, onChartModelsChange: setCharts }}
/>
\`\`\`

The option object is read by value, so an inline object is fine. Charts are built on MUI X Charts. Its code loads when the first chart opens. A grid with no open chart runs no chart code and adds no listeners beyond the Ctrl+Alt+C key.

## Opening a chart

| Where                       | What it charts                                  |
| --------------------------- | ----------------------------------------------- |
| Chart button in the toolbar | The selected cells                              |
| Ctrl+Alt+C (Cmd+Option+C)   | The selected cells, when the grid has the focus |
| Chart in the cell menu      | The selected cells, as the chosen type          |
| \`apiRef.openChart()\`        | The selected cells, \`ranges\`, or the pivot      |

With one cell or no cells selected, the chart covers every loaded row of the visible columns. With several ranges, the chart joins their rows and columns. A whole column selected with Ctrl+Space charts that column. Ranges across pinned columns follow the columns' order on screen.

While a pivot is on, every way of opening a chart charts the pivot. Select cells in the pivot grid first to chart only those.

## What the chart shows

- **Categories** come from the first text or date column in the range. Without one, the rows are numbered.
- **Series** come from the number columns, one series per column.
- **Type**: date categories with 3 or more rows and ranges over 30 rows open as lines, the rest as bars. The type switcher changes it.

| Type           | Shows                                                         |
| -------------- | ------------------------------------------------------------- |
| Bar            | Bars side by side per category                                |
| Stacked bar    | Bars stacked per category                                     |
| Horizontal bar | Bars from the left edge                                       |
| Line           | One line per series                                           |
| Area           | Lines with a filled area under them                           |
| Pie, Donut     | The first shown series. The 11 largest slices, then "Other"   |
| Scatter        | The first series across, the others up                        |
| Bar and line   | The first series as bars, the others as lines on a right axis |

The settings button in the panel's header shows and hides series and turns the legend and data labels on or off. It also sets the axis titles. Charts with more than 24 series open with the series after the 24th hidden.

## Large ranges

A series draws at most 1,000 points (\`maxPoints\`). Longer ranges average runs of rows into 1,000 points. Scatter charts take every nth row instead. The panel says so, for example "1,000 points (200,000 rows averaged)". A 1,000,000-cell range opens in well under a second.

With a data source, a chart covers the loaded rows only, and the panel says "Loaded rows only".

## Pivot charts

A pivot chart has one category per pivot row and one series per value column. Subtotal and grand total rows and columns are left out. The Totals switch in the settings adds them. Group rows are named by their path, for example "North / Laptops". A pivot wider than 500,000 cells charts its first value columns and says how many.

## Filtering the grid from a chart

A click on a bar, slice or point filters the grid to that category. Shift-click adds another category. A chip over the chart names the filter, and its delete button clears it. Range charts filter by the category column. Pivot charts filter by the row fields of the clicked row. While the filter is on, the chart keeps showing every category, so more can be added.

The filter is a Values filter on the column, so the column's filter menu and the filter chips show it too. Closing the chart clears it.

## Staying live

Edits, \`apiRef.updateRows\`, sorting, filters and pivot changes show in open charts within one frame. Any number of changes in one frame cost one read of the charted cells. Only the series whose values changed are reduced again. Updates closer than 400 ms apart skip the chart's animation, so a feed of 100 updates a second stays smooth.

Edits that show over the data before it changes, as with a synchronous \`onCellEditCommit\`, show at once in charts of up to 20,000 cells. Bigger charts show them when the data changes.

## The panel

A floating panel moves by its header and resizes by its corner. The move and resize buttons also work with the arrow keys. The dock button puts the panel under the grid, where it resizes by its bottom edge. Several charts can be open at once.

The download button saves a PNG or SVG file or copies a PNG image to the clipboard. The image has the chart's title, legend and background. Charts follow the MUI theme in light and dark: palette, typography and the series colors. \`colors\` sets your own series colors.

## API

| Method                      | Does                                                            |
| --------------------------- | --------------------------------------------------------------- |
| \`openChart(options?)\`       | Opens a chart and returns its id                                |
| \`closeChart(id)\`            | Closes it                                                       |
| \`updateChart(id, changes)\`  | Changes its type, titles, hidden series, legend, labels or dock |
| \`getChartModels()\`          | Lists the open charts                                           |
| \`downloadChart(id, format)\` | Downloads it as \`"png"\` or \`"svg"\`                              |

\`openChart\` works from the first render. It returns the chart's id at once, and the chart opens when the chart code has loaded. Until then \`getChartModels\`, \`updateChart\` and \`closeChart\` work on the waiting charts, in call order. Without \`chartsIntegration\`, \`openChart\` returns \`null\`.

\`openChart\` takes every field of \`GridChartModel\` but \`id\`: \`ranges\`, \`type\`, \`title\`, \`dock\`, \`hiddenSeries\`, axis titles, \`legend\`, \`dataLabels\`, \`includeTotals\` and \`source\`. \`onChartModelsChange\` runs after a chart opens, closes or changes.

Panel text follows the grid's \`locale\`: English, or Czech for \`cs\` locales.
`;export{e as default};