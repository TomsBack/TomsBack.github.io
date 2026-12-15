var e=`import PeopleIcon from "@mui/icons-material/PeopleAltOutlined";
import type { AtlasModule, AtlasSearchHit } from "../../contract";
import { CUSTOMER_COUNT, customer } from "../../data/entities";
import { atlasLanguage } from "../../shell/language";
import { customersText } from "./customersText";

const t = () => customersText(atlasLanguage());

const hit = (id: number): AtlasSearchHit => {
    const c = customer(id);
    return {
        title: c.name,
        subtitle: t().searchSubtitle(c.code, c.company, c.country),
        link: { module: "customers", params: { customerId: id } },
    };
};

let searcher: Worker | null = null;
let gen = 0;

/** Name, company and code over the million customers, in a worker; codes and ids answer at once. */
const search = (query: string, signal: AbortSignal): Promise<readonly AtlasSearchHit[]> => {
    const code = /^c?0*(\\d{1,7})$/i.exec(query.trim());
    if (code) {
        const id = Number(code[1]);
        return Promise.resolve(id < CUSTOMER_COUNT ? [hit(id)] : []);
    }
    searcher ??= new Worker(new URL("./customerSearchWorker.ts", import.meta.url), {
        type: "module",
    });
    const worker = searcher;
    const mine = ++gen;
    return new Promise((resolve, reject) => {
        const onMessage = (e: MessageEvent<{ gen: number; ids: number[] }>) => {
            if (e.data.gen !== mine) return;
            worker.removeEventListener("message", onMessage);
            resolve(e.data.ids.map(hit));
        };
        worker.addEventListener("message", onMessage);
        signal.addEventListener("abort", () => {
            worker.removeEventListener("message", onMessage);
            reject(signal.reason);
        });
        worker.postMessage({ gen: mine, query, limit: 8 });
    });
};

const loadSource = () => import("./customerSource");

export const module: AtlasModule = {
    id: "customers",
    get title() {
        return t().moduleTitle;
    },
    get description() {
        return t().moduleDescription;
    },
    icon: PeopleIcon,
    order: 10,
    load: () => import("./Customers"),
    urlKeys: ["view", "segment"],
    search,
    commands: [
        {
            id: "by-region",
            get title() {
                return t().commandRegion;
            },
            keywords: ["tree", "country", "group"],
            shortcut: "Alt+Shift+R",
            run: (workspace) => workspace.open({ module: "customers", params: { view: "region" } }),
        },
        {
            id: "offline",
            get title() {
                return t().commandOffline;
            },
            keywords: ["sync", "network"],
            run: (workspace) => {
                void loadSource().then(({ customerServer }) => {
                    const online = !customerServer.state.online;
                    customerServer.setOnline(online);
                    workspace.notify({
                        text: online ? t().nowOnline : t().nowOffline,
                        tone: online ? "success" : "warning",
                    });
                });
            },
        },
        {
            id: "sync",
            get title() {
                return t().commandSync;
            },
            keywords: ["offline", "upload"],
            run: () =>
                void loadSource().then(({ customerSource }) => customerSource.offline?.syncNow()),
        },
    ],
};
`;export{e as default};