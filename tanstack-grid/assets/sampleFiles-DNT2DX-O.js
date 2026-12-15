var e=`// Sample files made in the browser: a formatted workbook (written by exceljs) and CSV text.

const REGIONS = ["North", "South", "East", "West"];
const PRODUCTS = ["Laptop", "Monitor", "Keyboard", "Dock", "Headset"];

export const PEOPLE_CSV = [
    "Name,Department,Salary,Start date,Remote",
    ...["Ada", "Ben", "Cleo", "Dan", "Eva", "Finn", "Gita", "Hugo", "Iris", "Jan"].map(
        (name, i) =>
            \`\${name},\${["Sales", "Support", "R&D"][i % 3]},\${52_000 + i * 3_250},2021-0\${(i % 9) + 1}-1\${i % 9},\${i % 2 === 0}\`,
    ),
].join("\\n");

/** Two sheets; Sales has a merged title row, a bold header, number formats, fills and formulas. */
export const salesWorkbook = async (): Promise<File> => {
    const ExcelJS = await import("exceljs");
    const book = new ExcelJS.Workbook();
    const sales = book.addWorksheet("Sales");
    sales.addRow(["Sales by region, 2024"]).font = { bold: true, size: 14 };
    sales.mergeCells("A1:D1");
    const header = sales.addRow([
        "Region",
        "Month",
        "Product",
        "Revenue",
        "Margin",
        "Units",
        "Shipped",
        "Revenue per unit",
    ]);
    header.font = { bold: true };
    let r = 3;
    for (const region of REGIONS) {
        const first = r;
        for (let m = 0; m < 6; m++, r++) {
            const units = 20 + ((r * 37) % 180);
            const revenue = units * (90 + ((r * 13) % 400));
            sales.addRow([
                m === 0 ? region : null,
                new Date(Date.UTC(2024, m, 1)),
                PRODUCTS[r % PRODUCTS.length],
                revenue,
                0.08 + ((r * 7) % 30) / 100,
                units,
                new Date(Date.UTC(2024, m, 3 + (r % 20), 9 + (r % 8), (r * 7) % 60)),
            ]);
            sales.getCell(\`H\${r}\`).value = { formula: \`D\${r}/F\${r}\`, result: revenue / units };
            if (revenue > 60_000) {
                sales.getCell(\`D\${r}\`).fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: "FFC6EFCE" },
                };
                sales.getCell(\`D\${r}\`).font = { color: { argb: "FF006100" } };
            }
        }
        sales.mergeCells(\`A\${first}:A\${r - 1}\`);
    }
    sales.getColumn(2).numFmt = "mmm yyyy";
    sales.getColumn(4).numFmt = '"$"#,##0.00';
    sales.getColumn(5).numFmt = "0.0%";
    sales.getColumn(6).numFmt = "#,##0";
    sales.getColumn(7).numFmt = "d mmm, h:mm";
    sales.getColumn(8).numFmt = "#,##0.00 [$€-407]";

    const targets = book.addWorksheet("Targets");
    targets.addRow(["Region", "Target", "Reached"]).font = { bold: true };
    REGIONS.forEach((region, i) => targets.addRow([region, 250_000 + i * 50_000, i % 2 === 0]));
    targets.getColumn(2).numFmt = "#,##0 [$Kč-405]";

    return new File([await book.xlsx.writeBuffer()], "sales.xlsx");
};

/** \`n\` rows of orders as CSV. */
export const largeCsv = (n: number): File => {
    const parts = ["Order,Region,Product,Amount,Date,Paid"];
    for (let i = 0; i < n; i++) {
        const day = String((i % 28) + 1).padStart(2, "0");
        const month = String((i % 12) + 1).padStart(2, "0");
        parts.push(
            \`\${100_000 + i},\${REGIONS[i % 4]},\${PRODUCTS[i % 5]},\${((i * 7919) % 100_000) / 100},2024-\${month}-\${day},\${i % 3 !== 0}\`,
        );
    }
    return new File([parts.join("\\n")], \`orders-\${n}.csv\`, { type: "text/csv" });
};
`;export{e as default};