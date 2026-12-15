var e=`import { useGridLanguage } from "../../../index";

interface UpText {
    /** Screen reader name of the ".." row. */
    upTo: (parent: string) => string;
    /** The setting that shows the ".." row. */
    upRow: string;
}

const EN: UpText = { upTo: (parent) => \`Up to \${parent}\`, upRow: '".." row' };
const CS: UpText = { upTo: (parent) => \`Nahoru: \${parent}\`, upRow: 'Řádek ".."' };

/** The ".." row's text in the grid's language (the demo shell's language switch). */
export const useUpText = (): UpText => (useGridLanguage().startsWith("cs") ? CS : EN);
`;export{e as default};