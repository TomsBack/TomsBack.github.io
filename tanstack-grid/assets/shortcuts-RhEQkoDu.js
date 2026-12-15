var e=`// Shortcut text such as "Alt+O" or "Ctrl+Shift+K", matched against key events.

export interface KeyCombo {
    readonly ctrl: boolean;
    readonly alt: boolean;
    readonly shift: boolean;
    readonly key: string;
}

const NAMED: Record<string, string> = {
    esc: "escape",
    left: "arrowleft",
    right: "arrowright",
    up: "arrowup",
    down: "arrowdown",
    space: " ",
};

export const parseShortcut = (text: string): KeyCombo | null => {
    const parts = text.split("+").map((p) => p.trim().toLowerCase());
    // "Alt++" names the plus key.
    if (text.endsWith("++")) parts.splice(-2, 2, "+");
    const key = parts.pop();
    if (!key) return null;
    const mods = new Set(parts);
    return {
        ctrl: mods.has("ctrl") || mods.has("cmd") || mods.has("mod"),
        alt: mods.has("alt") || mods.has("option"),
        shift: mods.has("shift"),
        key: NAMED[key] ?? key,
    };
};

/** The key a press produced, without the Shift or Alt change of the character (Alt+1 on a Mac). */
const keyOf = (e: KeyboardEvent): string => {
    if (/^Digit\\d$/.test(e.code)) return e.code.slice(5);
    if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase();
    if (e.code === "Backslash") return "\\\\";
    if (e.code === "Comma") return ",";
    if (e.code === "Period") return ".";
    if (e.code === "Slash") return e.shiftKey ? "?" : "/";
    return e.key.toLowerCase();
};

export const matchesShortcut = (combo: KeyCombo, e: KeyboardEvent): boolean => {
    const key = keyOf(e);
    // "?" is Shift+/ on most layouts: the shift is part of the character.
    const shift = combo.key === "?" ? true : combo.shift;
    return (
        key === combo.key &&
        (e.ctrlKey || e.metaKey) === combo.ctrl &&
        e.altKey === combo.alt &&
        e.shiftKey === shift
    );
};

/** A press in a text field: plain keys belong to it, only Ctrl or Alt combos reach the shell. */
export const typingTarget = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    if (!t || !(t instanceof HTMLElement)) return false;
    return t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
};

/** \`aria-keyshortcuts\` form: "Alt+O". */
export const ariaShortcut = (text: string): string =>
    text
        .split("+")
        .map((p) => (p.length === 1 ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1)))
        .join("+");
`;export{e as default};