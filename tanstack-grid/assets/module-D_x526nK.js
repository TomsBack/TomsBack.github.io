var e=`import HomeIcon from "@mui/icons-material/HomeOutlined";
import type { AtlasModule } from "../../contract";
import { atlasLanguage } from "../../shell/language";
import { morningAlerts, today } from "./homeData";
import { homeText } from "./homeText";

const t = () => homeText(atlasLanguage());

export const module: AtlasModule = {
    id: "home",
    get title() {
        return t().moduleTitle;
    },
    get description() {
        return t().moduleDescription;
    },
    icon: HomeIcon,
    order: 0,
    load: () => import("./Home"),
    urlKeys: ["severity"],
    commands: [
        {
            id: "high-alerts",
            get title() {
                return t().commandAlerts;
            },
            keywords: ["alerts", "urgent", "upozornění"],
            shortcut: "Alt+Shift+A",
            run: (workspace) => workspace.open({ module: "home", params: { severity: "high" } }),
        },
    ],
    // The morning's alerts by what they are about; 48 rows, so no worker.
    search: async (query, signal) => {
        const q = query.toLowerCase();
        const text = t();
        const hits = morningAlerts(today())
            .filter(
                (a) =>
                    a.subject.toLowerCase().includes(q) ||
                    text.kindLabel[a.kind].toLowerCase().includes(q),
            )
            .slice(0, 5);
        signal.throwIfAborted();
        return hits.map((a) => ({
            title: a.subject,
            subtitle: text.searchAlert(text.kindLabel[a.kind]),
            link: a.link,
        }));
    },
};
`;export{e as default};