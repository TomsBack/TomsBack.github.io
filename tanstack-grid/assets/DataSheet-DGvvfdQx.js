var e=`import { Stack } from "@mui/material";
import { useCallback, type JSX, type ReactNode, type RefObject } from "react";

import Grid, {
    type ConditionalFormatRule,
    type GridApi,
    type GridColumnDef,
    type GridMergedCell,
    type OnCellEditCommit,
} from "../../../../../index";
import { eachSliced, type SheetRow } from "./datasets";
import type { StudioText } from "./text";

/** The rows of a sheet: an opened dataset or an imported file. */
export interface DataSheetModel {
    readonly rows: SheetRow[];
    /** Row index by id, for edits in place. */
    readonly index: Map<string, number>;
    readonly formats?: readonly ConditionalFormatRule<SheetRow>[];
    readonly merges?: readonly GridMergedCell[];
    /** Imported with its formulas. */
    readonly formulas?: boolean;
}

/** Row id to position, built in slices: 600,000 ids take about a second. */
export async function indexRows(
    rows: readonly SheetRow[],
    signal: AbortSignal,
): Promise<Map<string, number> | null> {
    const index = new Map<string, number>();
    return (await eachSliced(rows.length, (i) => index.set(rows[i].id, i), signal)) ? index : null;
}

/** Replaces one row of the sheet's own array; false when the id is not in it. */
export const writeCell = (
    sheet: DataSheetModel,
    id: string,
    field: string,
    value: unknown,
): boolean => {
    const at = sheet.index.get(id);
    if (at === undefined) return false;
    sheet.rows[at] = { ...sheet.rows[at], [field]: value };
    return true;
};

const FEATURES = { pagination: false, quickFilter: true, find: true } as const;
const FORMULAS = { formulaBar: true } as const;
const CHARTS = { dock: "floating" } as const;
const rowId = (r: SheetRow) => r.id;

export interface DataSheetProps {
    readonly sheet: DataSheetModel;
    readonly columns: GridColumnDef<SheetRow>[];
    readonly text: StudioText;
    readonly profiles: boolean;
    readonly apiRef: RefObject<GridApi<SheetRow> | null>;
    readonly label: string;
    /** Runs after an edit is in the sheet's rows. */
    readonly onEdited: () => void;
    readonly toolbarEnd?: ReactNode;
}

/**
 * One editable sheet. Edits replace the row in the sheet's array and reach the grid through
 * \`updateRows\`, so a 600,000-row sheet keeps its data array and rebuilds no row model per edit.
 */
export default function DataSheet({
    sheet,
    columns,
    text,
    profiles,
    apiRef,
    label,
    onEdited,
    toolbarEnd,
}: DataSheetProps): JSX.Element {
    const commit = useCallback<OnCellEditCommit<SheetRow>>(
        ({ rowId: id, columnId, value }) => {
            if (!writeCell(sheet, id, columnId, value)) return;
            apiRef.current?.updateRows([{ id, [columnId]: value }]);
            onEdited();
        },
        [sheet, apiRef, onEdited],
    );

    return (
        <Stack sx={{ flex: 1, minHeight: 0 }}>
            <Grid<SheetRow>
                data={sheet.rows}
                columns={columns}
                getRowId={rowId}
                locale={text.grid}
                height="100%"
                features={FEATURES}
                cellSelection
                chartsIntegration={CHARTS}
                columnProfiles={profiles}
                conditionalFormatting={sheet.formats}
                mergedCells={sheet.merges}
                formulas={sheet.formulas ? FORMULAS : undefined}
                onCellEditCommit={commit}
                initialDensity="compact"
                slotProps={toolbarEnd ? { toolbar: { endContent: toolbarEnd } } : undefined}
                apiRef={apiRef}
                aria-label={label}
            />
        </Stack>
    );
}
`;export{e as default};