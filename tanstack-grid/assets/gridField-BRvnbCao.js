var e=`import AddIcon from "@mui/icons-material/Add";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import { Box, Button, Chip, FormHelperText, IconButton, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
    createContext,
    type FocusEvent,
    type JSX,
    type RefObject,
    use,
    useCallback,
    useEffect,
    useMemo,
    useRef,
} from "react";

import Grid, {
    type GridApi,
    type GridCellDecoration,
    type GridColumnDef,
    type OnCellEditCommit,
} from "../../../index";
import { changedCells, type Issue } from "./formModel";

// The remove buttons' handler, so the column defs stay the same while the value changes.
const RemoveContext = createContext<((id: string) => void) | null>(null);

function RemoveButton({ id, label }: { id: string; label: string }): JSX.Element {
    const remove = use(RemoveContext);
    return (
        <IconButton
            size="small"
            aria-label={label}
            tabIndex={-1}
            onClick={(event) => {
                event.stopPropagation();
                remove?.(id);
            }}
        >
            <DeleteOutlinedIcon fontSize="small" />
        </IconButton>
    );
}

export interface GridFieldProps<T extends { id: string }> {
    label: string;
    /** The rows: the field's value. */
    value: T[];
    onChange: (next: T[]) => void;
    /** The value at load or the last save: changed cells are marked against it. */
    initial: readonly T[];
    columns: GridColumnDef<T>[];
    /** Column ids compared for changes. */
    fields: readonly (keyof T & string)[];
    issues: readonly Issue[];
    /** Problems show once the field was left or a check ran. */
    showIssues: boolean;
    touched: boolean;
    onBlur: () => void;
    /** A blank row and the column its editor opens on. */
    newRow: () => T;
    firstField: keyof T & string;
    addLabel: string;
    removeLabel: string;
    apiRef: RefObject<GridApi<T> | null>;
    addRef: RefObject<HTMLButtonElement | null>;
}

/** A grid as one form field: value and onChange, changed cells, problems in cells and below. */
export function GridField<T extends { id: string }>({
    label,
    value,
    onChange,
    initial,
    columns,
    fields,
    issues,
    showIssues,
    touched,
    onBlur,
    newRow,
    firstField,
    addLabel,
    removeLabel,
    apiRef,
    addRef,
}: GridFieldProps<T>): JSX.Element {
    const theme = useTheme();
    const changed = useMemo(() => changedCells(value, initial, fields), [value, initial, fields]);
    const dirty = changed.length > 0 || value.length !== initial.length;
    const decorations = useMemo(() => {
        const marks: GridCellDecoration[] = changed.map(({ id, field }) => ({
            id,
            field,
            variant: "fill",
            color: theme.palette.info.main,
        }));
        if (showIssues)
            for (const issue of issues)
                if (issue.rowId && issue.column)
                    marks.push({
                        id: issue.rowId,
                        field: issue.column,
                        invalid: true,
                        description: issue.message,
                    });
        return marks;
    }, [changed, issues, showIssues, theme]);
    const fieldErrors = showIssues ? issues.filter((i) => !i.rowId) : [];

    const valueRef = useRef(value);
    useEffect(() => {
        valueRef.current = value;
    });
    const remove = useCallback(
        (id: string) => onChange(valueRef.current.filter((r) => r.id !== id)),
        [onChange],
    );
    const onCellEditCommit = useCallback<OnCellEditCommit<T>>(
        ({ rowId, columnId, value: next }) =>
            onChange(
                valueRef.current.map((r) => (r.id === rowId ? { ...r, [columnId]: next } : r)),
            ),
        [onChange],
    );
    const withRemove = useMemo<GridColumnDef<T>[]>(
        () => [
            ...columns,
            {
                id: "remove",
                header: "",
                size: 52,
                enableSorting: false,
                enableColumnFilter: false,
                enableResizing: false,
                meta: { title: removeLabel },
                cell: ({ row }) => <RemoveButton id={row.id} label={removeLabel} />,
            },
        ],
        [columns, removeLabel],
    );

    // A new row opens its first cell's editor once the grid has it.
    const opening = useRef<string | null>(null);
    useEffect(() => {
        const id = opening.current;
        if (!id || !value.some((r) => r.id === id)) return;
        opening.current = null;
        apiRef.current?.startCellEditMode({ id, field: firstField });
    }, [value, apiRef, firstField]);
    const add = () => {
        const row = newRow();
        opening.current = row.id;
        onChange([...valueRef.current, row]);
    };

    const leave = (event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onBlur();
    };

    return (
        <Box onBlur={leave} sx={{ mb: 1.5 }}>
            <Stack direction="row" useFlexGap sx={{ alignItems: "center", gap: 1, mb: 1 }}>
                <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
                    {label}
                </Typography>
                {dirty && <Chip size="small" color="info" variant="outlined" label="Modified" />}
                {touched && <Chip size="small" variant="outlined" label="Visited" />}
                <Box sx={{ flex: 1 }} />
                <Button ref={addRef} size="small" startIcon={<AddIcon />} onClick={add}>
                    {addLabel}
                </Button>
            </Stack>
            <RemoveContext value={remove}>
                <Grid<T>
                    data={value}
                    columns={withRemove}
                    getRowId={(r) => r.id}
                    apiRef={apiRef}
                    height="auto"
                    initialDensity="compact"
                    cellDecorations={decorations}
                    onCellEditCommit={onCellEditCommit}
                    features={{
                        pagination: false,
                        toolbar: false,
                        selectionColumn: false,
                        groupingZone: false,
                        virtualization: false,
                        columnReorder: false,
                    }}
                    aria-label={label}
                />
            </RemoveContext>
            {/* One line kept free, as a text field's helper text, so a message moves nothing. */}
            {fieldErrors.length === 0 ? (
                <FormHelperText> </FormHelperText>
            ) : (
                fieldErrors.map((issue) => (
                    <FormHelperText key={issue.message} error>
                        {issue.message}
                    </FormHelperText>
                ))
            )}
        </Box>
    );
}
`;export{e as default};