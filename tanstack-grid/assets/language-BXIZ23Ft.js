var e=`// The workspace language outside React: module titles and command titles are plain fields in the
// contract, so getters on them read this value (see \`localized\`).
import type { AtlasText, AtlasWorkspace } from "../contract";

export type AtlasLanguage = AtlasWorkspace["language"];

let current: AtlasLanguage = "en";

export const atlasLanguage = (): AtlasLanguage => current;

export const setAtlasLanguage = (language: AtlasLanguage): void => {
    current = language;
};

/** A string field that follows the workspace language: \`{ get title() { return t(...) } }\`. */
export const localized = (en: string, cs: string): string => (current === "cs" ? cs : en);

/** \`Intl\` tag of the workspace language. */
export const languageTag = (language: AtlasLanguage): string =>
    language === "cs" ? "cs-CZ" : "en-US";

/** A module's or command's text in the workspace language. */
export const textIn = (text: AtlasText, language: AtlasLanguage): string =>
    typeof text === "string" ? text : text[language];
`;export{e as default};