var e=`import { setupSqliteWorker } from "../../../worker";
import {
    createPersonBuffer,
    generatePeopleRangeInto,
    type Person,
} from "../../playground/peopleData";

// The columns the IndexedDB and OPFS workers keep (peopleWorker.ts), so all three store the same.
const KEPT = [
    "id",
    "firstName",
    "lastName",
    "department",
    "role",
    "contractType",
    "country",
    "city",
    "age",
    "salary",
    "rating",
    "yearsOfService",
    "vacationDaysUsed",
    "performanceScore",
    "zodiacSign",
    "birthDate",
    "hireDate",
    "lastLogin",
    "terminationDate",
    "bio",
    "isActive",
    "remoteWork",
] as const satisfies readonly (keyof Person)[];

type Kept = Pick<Person, (typeof KEPT)[number]>;

// The same people the other workers build, made here so no row crosses from the page.
let people: Person[] = [];
let rows: Kept[] = [];
setupSqliteWorker<Kept>({
    loadBatch: (start, end) => {
        const size = end - start;
        if (people.length !== size) {
            people = createPersonBuffer(size);
            rows = people.map(() => ({}) as Kept);
        }
        generatePeopleRangeInto(people, start, end, 1, false);
        for (let i = 0; i < size; i++) {
            const from = people[i] as unknown as Record<string, unknown>;
            const to = rows[i] as unknown as Record<string, unknown>;
            for (const key of KEPT) to[key] = from[key];
        }
        return rows;
    },
});
`;export{e as default};