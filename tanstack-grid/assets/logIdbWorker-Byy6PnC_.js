var e=`import { indexFields, setupIdbWorker } from "../../../worker";
import {
    buildMessages,
    HOSTS,
    hostOf,
    isIncident,
    LEVELS,
    levelOf,
    type LogLine,
    messageOf,
    minuteOfLine,
    savedLogBase,
    schedule,
    serviceOf,
    SERVICES,
    timeOf,
    traceOf,
} from "./logData";

const table = buildMessages();
const starts = schedule();
const base = savedLogBase();

// Each worker builds its own lines from their index; nothing crosses from the page.
setupIdbWorker<LogLine>({
    loadRange: (target, start, end) => {
        let m = minuteOfLine(starts, start);
        for (let i = start; i < end; i++) {
            if (starts[m + 1] <= i) m = minuteOfLine(starts, i, m);
            const level = levelOf(i, isIncident(m));
            const service = serviceOf(i);
            const line = target[i - start];
            line.id = i;
            line.time = new Date(timeOf(base, starts, m, i));
            line.level = LEVELS[level];
            line.service = SERVICES[service];
            line.host = HOSTS[hostOf(i, service)];
            line.trace = traceOf(i);
            line.message = table.dict[messageOf(table, i, service, level)];
        }
        return end - start;
    },
    createRangeBuffer: (size) =>
        Array.from({ length: size }, () => ({
            id: 0,
            time: new Date(0),
            level: "info" as LogLine["level"],
            service: "",
            host: "",
            trace: 0,
            message: "",
        })),
    getRowId: (line) => line.id,
    skipThickStore: true,
    indexed: indexFields<LogLine>(["id", "time", "level", "service", "host", "trace", "message"]),
});
`;export{e as default};