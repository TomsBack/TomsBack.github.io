var e=`// Letters in order, accents optional: "nw ord" finds "New order", "zak" finds "Zákazníci".

const fold = (text: string): string => text.normalize("NFD").replace(/\\p{M}/gu, "").toLowerCase();

export interface FuzzyMatch {
    readonly score: number;
    /** Indexes of the matched characters in the text. */
    readonly marks: readonly number[];
}

const isWordStart = (text: string, at: number) => at === 0 || /[\\s:/(.-]/.test(text[at - 1]);

/** Null when the letters of \`query\` (spaces ignored) do not appear in order in \`text\`. */
export const fuzzyMatch = (query: string, text: string): FuzzyMatch | null => {
    const q = fold(query).replace(/\\s+/g, "");
    if (!q) return { score: 0, marks: [] };
    // Folding drops combining marks only, so indexes stay aligned for precomposed text.
    const t = fold(text);
    if (t.length !== text.length) return t.includes(q) ? { score: 1, marks: [] } : null;
    const marks: number[] = [];
    let score = 0;
    let from = 0;
    let previous = -2;
    for (const ch of q) {
        // Prefer the next word start that holds the letter, else the next letter.
        let at = -1;
        for (let i = from; i < t.length; i++) {
            if (t[i] !== ch) continue;
            if (i === previous + 1 || isWordStart(t, i)) {
                at = i;
                break;
            }
            if (at < 0) at = i;
        }
        if (at < 0) return null;
        score += at === previous + 1 ? 3 : isWordStart(t, at) ? 2 : 0;
        marks.push(at);
        previous = at;
        from = at + 1;
    }
    // Shorter texts and earlier first letters rank higher.
    score -= marks[0] * 0.1 + t.length * 0.01;
    return { score, marks };
};

/** Items whose text matches, best first; \`keywords\` match too but never outrank the text. */
export const rankFuzzy = <T>(
    query: string,
    items: readonly T[],
    text: (item: T) => string,
    keywords?: (item: T) => string | undefined,
): { item: T; marks: readonly number[] }[] => {
    if (!query.trim()) return items.map((item) => ({ item, marks: [] }));
    const hits: { item: T; marks: readonly number[]; score: number; at: number }[] = [];
    items.forEach((item, at) => {
        const own = fuzzyMatch(query, text(item));
        if (own) {
            hits.push({ item, marks: own.marks, score: own.score + 100, at });
            return;
        }
        const extra = keywords?.(item);
        const other = extra ? fuzzyMatch(query, extra) : null;
        if (other) hits.push({ item, marks: [], score: other.score, at });
    });
    return hits.sort((a, b) => b.score - a.score || a.at - b.at);
};
`;export{e as default};