var e=`import { indexFields, setupIdbWorker } from "../../../worker";
import {
    createPersonBuffer,
    generatePeopleRangeInto,
    type Person,
} from "../../playground/peopleData";

// Each worker generates its own rows; nothing crosses from the main thread.
setupIdbWorker<Person>({
    loadRange: (target, start, end) => generatePeopleRangeInto(target, start, end, 1, false),
    createRangeBuffer: (size) => createPersonBuffer(size),
    getRowId: (p) => p.id,
    skipThickStore: true,
    indexed: {
        ...indexFields<Person>([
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
        ]),
        // Booleans index as the "Yes" and "No" the columns show.
        isActive: (p) => (p.isActive ? "Yes" : "No"),
        remoteWork: (p) => (p.remoteWork ? "Yes" : "No"),
    },
});
`;export{e as default};