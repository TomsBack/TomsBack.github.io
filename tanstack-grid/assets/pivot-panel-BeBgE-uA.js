var e=`# Pivot panel

The pivot panel builds a pivot by dragging fields into Rows, Columns and Values.

\`\`\`tsx
<Grid data={sales} columns={columns} features={{ pivot: true }} />
\`\`\`

\`features.pivot\` adds a Pivot button to the toolbar. The button opens the side panel on its Pivot tab. The Columns and Filters tabs stay as they are. The panel code loads the first time the tab opens.

## Parts of the panel

| Part                  | What it does                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Pivot mode            | Turns the pivot on and off (\`pivotActive\`). Off shows the rows again.                                                                        |
| Field search          | Narrows the field list. Case and accents are ignored, and every word must match.                                                             |
| Field list            | One row per data column. A checkbox adds the field: numbers to Values as a sum, other fields to Rows. Unchecking removes it from every zone. |
| Rows, Columns, Values | The pivot's zones, in order. Each field shows as a chip.                                                                                     |
| Totals                | Row subtotals, column subtotals and grand totals (\`pivotTotals\`).                                                                            |
| Chart this pivot      | With \`chartsIntegration\`, opens a chart of the pivot. It works while the pivot is on and has a value.                                        |
| Deferred update       | Holds changes until Apply. Use it when each change takes long on big data.                                                                   |

The field list mounts only the rows in view, so a grid with 1000 columns opens the panel as fast as one with 20.

## Moving fields

- **Mouse:** drag a field or a chip. A drag starts after the pointer moves 4 px, so a click still checks the box.
- **Touch:** hold a field or a chip for 250 ms, then drag it.
- **Keyboard:** Tab to a drag handle and press Space. Arrow keys move the field, Space drops it, and Escape cancels. Escape during a drag does not close the side panel.
- **Menus:** every field and chip has a menu with Move up, Move down, Add to rows, Add to columns, Add to values and Remove.

Dropping a chip on the field list removes it. The X on a chip removes it too.

## Value settings

The tune button on a value chip opens its settings. Changes apply at once.

| Setting        | Choices                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------- |
| Aggregation    | Sum, Average, Count, Min, Max, Distinct count, and the names in \`pivotAggregationFunctions\` |
| Show values as | Plain value, % of grand total, % of row total, % of column total                            |
| Number format  | Column format, Integer, 2 decimals, Percent, Compact                                        |
| Display name   | The value's header text. Empty uses the default.                                            |

A percentage shows the sum of the field as a share. While one is chosen, the aggregation stays Sum. The model stores it as \`aggFunc: "percentOfTotal"\`, \`"percentOfRow"\` or \`"percentOfColumn"\`.

## Date fields

A date field in Rows or Columns has a grouping picker: Year, Quarter, Month, Day or Exact date. The model stores a grouped date as \`<field>-year\`, \`<field>-quarter\`, \`<field>-month\` or \`<field>-day\`.

Adding a date field picks a grouping that is not used yet: years first, then months. To compare years, add the date to Columns (years) and again to Rows (months).

## State

The panel reads and writes the grid's pivot state. Each part can be controlled.

| Panel part               | State                               | Change callback       |
| ------------------------ | ----------------------------------- | --------------------- |
| Zones and value settings | \`pivotModel\`, \`initialPivotModel\`   | \`onPivotModelChange\`  |
| Pivot mode               | \`pivotActive\`, \`initialPivotActive\` | \`onPivotActiveChange\` |
| Totals                   | \`pivotTotals\`                       | \`onPivotTotalsChange\` |

With \`persistence\`, the panel's open state and tab are saved with the side panel.

## Text

Every string of the panel is in the \`pivotPanel\` section of the grid's text. Czech is included.
`;export{e as default};