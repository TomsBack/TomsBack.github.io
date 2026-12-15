var e=`// A supplier's price list as a Czech spreadsheet app saves CSV: semicolons, decimal commas,
// spaces between thousands and day-first dates. The importer sniffs all of it.
import { hash01, product } from "../../data/entities";

const ROWS = 2_000;
const czk = (value: number) =>
    value.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function samplePriceList(): File {
    const lines = ["Kód;Název;Kategorie;Cena;Změna;Platí od"];
    for (let i = 0; i < ROWS; i++) {
        const p = product(i * 25);
        const change = Math.round((hash01(61, i) * 0.16 - 0.05) * 1000) / 10;
        const price = p.price * 23.5 * (1 + change / 100);
        const day = 1 + Math.floor(hash01(62, i) * 28);
        const month = 1 + Math.floor(hash01(63, i) * 3);
        lines.push(
            [
                p.sku,
                p.name,
                p.category,
                czk(price),
                \`\${czk(change)} %\`,
                \`\${day}. \${month}. 2027\`,
            ].join(";"),
        );
    }
    return new File([lines.join("\\r\\n")], "meridian-cenik-2027.csv", { type: "text/csv" });
}
`;export{e as default};