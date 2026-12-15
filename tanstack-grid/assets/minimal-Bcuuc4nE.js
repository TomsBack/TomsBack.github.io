var e=`import type { JSX } from "react";
import Grid, { numberColumn, textColumn } from "../../../index";
import { makeEmployees, type Employee } from "../../data/d1-employees";

const rows = makeEmployees(100);

const columns = [
    numberColumn<Employee>("id", { header: "ID", size: 80 }),
    textColumn<Employee>("name"),
    textColumn<Employee>("department"),
    textColumn<Employee>("city"),
];

export default function MinimalDemo(): JSX.Element {
    return <Grid data={rows} columns={columns} />;
}
`;export{e as default};