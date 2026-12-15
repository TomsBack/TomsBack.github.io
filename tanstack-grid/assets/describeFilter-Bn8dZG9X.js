var e=`import {
    FilterChoice,
    FilterOperator,
    type FilterResult,
    type GridDatePreset,
    type QueryRule,
} from "../../../index";

const CHOICES: Record<FilterChoice, string> = {
    [FilterChoice.Equal]: "=",
    [FilterChoice.NotEqual]: "≠",
    [FilterChoice.StartsWith]: "starts with",
    [FilterChoice.EndsWith]: "ends with",
    [FilterChoice.Contains]: "contains",
    [FilterChoice.NotContains]: "doesn't contain",
    [FilterChoice.LessThan]: "<",
    [FilterChoice.LessThanOrEqual]: "≤",
    [FilterChoice.GreaterThan]: ">",
    [FilterChoice.GreaterThanOrEqual]: "≥",
    [FilterChoice.Between]: "between",
    [FilterChoice.HasAny]: "has any of",
    [FilterChoice.HasAll]: "has all of",
    [FilterChoice.HasNone]: "has none of",
    [FilterChoice.IsEmpty]: "is empty",
};

const numbers = new Intl.NumberFormat("en-US");
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

const operand = (value: unknown): string =>
    value instanceof Date
        ? dates.format(value)
        : typeof value === "number"
          ? numbers.format(value)
          : \`"\${String(value)}"\`;

const describeRule = (rule: QueryRule, own: string, nested = false): string => {
    if (rule.kind === "group") {
        const joiner = rule.combinator === FilterOperator.Or ? " or " : " and ";
        const text = rule.children.map((child) => describeRule(child, own, true)).join(joiner);
        return nested && rule.children.length > 1 ? \`(\${text})\` : text;
    }
    // Rules on another column name it.
    const field = rule.field === own ? "" : \`\${rule.field} \`;
    const preset = rule.value as GridDatePreset | null;
    if (preset && typeof preset === "object" && "preset" in preset)
        return \`\${field}in \${preset.preset}\${preset.days ? \` (\${preset.days} days)\` : ""}\`;
    if (rule.choice === FilterChoice.Between && Array.isArray(rule.value))
        return \`\${field}\${operand(rule.value[0])} to \${operand(rule.value[1])}\`;
    return \`\${field}\${CHOICES[rule.choice]} \${operand(rule.value)}\`;
};

/** A column filter value as chip text: checked values and its rules. */
export const describeFilter = (value: unknown, columnId: string): string => {
    const filter = value as FilterResult;
    const parts = filter.selected ? [[...filter.selected].sort().join(", ")] : [];
    if (filter.rules) parts.push(describeRule(filter.rules, columnId, parts.length > 0));
    return parts.join(" and ");
};
`;export{e as default};