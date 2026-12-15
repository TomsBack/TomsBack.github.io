var e=`import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { Avatar, Chip, LinearProgress } from "@mui/material";

import {
    dateColumn,
    numberColumn,
    textColumn,
    type GridColumnDef,
    type GridRow,
} from "../../../index";
import { ASSIGNEES, isOverdue, PRIORITIES, STATUSES, type Task } from "./tasks";

type ChipColor = "default" | "primary" | "secondary" | "success" | "warning" | "info" | "error";

const STATUS_COLORS: Record<string, ChipColor> = {
    Backlog: "default",
    "To do": "info",
    "In progress": "primary",
    "In review": "secondary",
    Done: "success",
};
const PRIORITY_COLORS: Record<string, ChipColor> = {
    Low: "default",
    Medium: "info",
    High: "warning",
    Urgent: "error",
};
const AVATAR_COLORS = ["#1e88e5", "#43a047", "#8e24aa", "#f4511e", "#00897b", "#6d4c41"];

const initials = (name: string) =>
    name
        .split(" ")
        .map((part) => part[0])
        .join("");

const avatarColor = (name: string) => AVATAR_COLORS[name.length % AVATAR_COLORS.length];

export function AssigneeAvatar({ name, size = 24 }: { name: string; size?: number }) {
    return (
        <Avatar
            aria-hidden
            sx={{ width: size, height: size, fontSize: size * 0.45, bgcolor: avatarColor(name) }}
        >
            {initials(name)}
        </Avatar>
    );
}

export function StatusChip({ status }: { status: string }) {
    return <Chip size="small" label={status} color={STATUS_COLORS[status] ?? "default"} />;
}

const required = (value: unknown) => {
    const text = String(value ?? "").trim();
    if (!text) return "Required";
    return text.length > 80 ? "80 characters or fewer" : null;
};
const percent = (value: unknown) =>
    typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100
        ? null
        : "A whole number from 0 to 100";
const hours = (value: unknown) =>
    typeof value === "number" && value > 0 && value <= 200 ? null : "Between 0 and 200 hours";
const aDate = (value: unknown) => (value instanceof Date ? null : "Pick a date");

const priorityRank = (row: GridRow<Task>) =>
    PRIORITIES.indexOf(row.original.priority as (typeof PRIORITIES)[number]);

export const DUE_FORMAT: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
};
const dueText = new Intl.DateTimeFormat("en-US", DUE_FORMAT);

type Info = { row: GridRow<Task>; cell: { getIsGrouped: () => boolean } };

/** Group rows show only their grouped cell and aggregates, never a leaf's value. */
const onGroupRow = (info: Info) => info.row.getIsGrouped() && !info.cell.getIsGrouped();

/** The task columns; \`now\` is the day the overdue check compares against. */
export const taskColumns = (now: Date): GridColumnDef<Task>[] => [
    numberColumn<Task>("id", { header: "ID", size: 80 }),
    textColumn<Task>("title", { size: 240, meta: { editable: true, validate: required } }),
    textColumn<Task>("status", {
        size: 140,
        meta: { editable: true, editor: "select", editorOptions: STATUSES },
        cell: (info) => (onGroupRow(info) ? null : <StatusChip status={String(info.getValue())} />),
    }),
    textColumn<Task>("assignee", {
        size: 180,
        meta: { editable: true, editor: "select", editorOptions: ASSIGNEES },
        cell: (info) => {
            if (onGroupRow(info)) return null;
            const name = String(info.getValue());
            return (
                <span className="tracker-person">
                    <AssigneeAvatar name={name} />
                    <span className="tg-truncate">{name}</span>
                </span>
            );
        },
    }),
    textColumn<Task>("priority", {
        size: 120,
        sortFn: (a: GridRow<Task>, b: GridRow<Task>) => priorityRank(a) - priorityRank(b),
        meta: { editable: true, editor: "select", editorOptions: PRIORITIES },
        cell: (info) => {
            if (onGroupRow(info)) return null;
            const priority = String(info.getValue());
            return (
                <Chip
                    size="small"
                    variant="outlined"
                    label={priority}
                    color={PRIORITY_COLORS[priority] ?? "default"}
                />
            );
        },
    }),
    numberColumn<Task>("progress", {
        size: 170,
        aggregationFn: "mean",
        aggregatedCell: (info) => \`\${Math.round(info.getValue() as number)}% average\`,
        meta: { editable: true, validate: percent },
        cell: (info) => {
            if (onGroupRow(info)) return null;
            const value = info.getValue() as number;
            return (
                <span className="tracker-progress">
                    <LinearProgress
                        variant="determinate"
                        value={value}
                        color={value === 100 ? "success" : "primary"}
                        aria-label={\`Progress of task \${info.row.original.id}\`}
                    />
                    <span>{value}%</span>
                </span>
            );
        },
    }),
    dateColumn<Task>("due", {
        header: "Due date",
        size: 150,
        locale: "en-US",
        format: DUE_FORMAT,
        meta: { editable: true, validate: aDate },
        cell: (info) => {
            if (onGroupRow(info)) return null;
            const task = info.row.original;
            const text = dueText.format(info.getValue() as Date);
            if (!isOverdue(task, now)) return text;
            return (
                <span className="tracker-overdue" title="Overdue">
                    <WarningAmberIcon fontSize="inherit" aria-label="Overdue" />
                    {text}
                </span>
            );
        },
    }),
    numberColumn<Task>("estimate", {
        header: "Estimate (h)",
        size: 130,
        aggregationFn: "sum",
        meta: { editable: true, validate: hours, footer: "sum" },
    }),
    textColumn<Task>("project", { size: 140 }),
];
`;export{e as default};