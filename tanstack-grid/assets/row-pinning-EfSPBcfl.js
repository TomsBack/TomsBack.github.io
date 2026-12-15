var e=`import { Button, GlobalStyles } from "@mui/material";
import { useState } from "react";

import Grid, { numberColumn, textColumn, type GridColumnDef, type GridState } from "../../../index";
import { ControlBar, ValueRow } from "../../shell/controls";

interface Player {
    id: string;
    name: string;
    team: string;
    points: number;
    wins: number;
    streak: number;
}

const NAMES = ["Nova", "Rook", "Echo", "Vega", "Juno", "Orion", "Pixel", "Blaze", "Kite", "Moss"];
const TEAMS = ["Red", "Blue", "Green", "Gold"];

const makePlayers = (): Player[] => {
    const players = Array.from({ length: 1_000 }, (_, i) => ({
        id: \`p\${i + 1}\`,
        name: \`\${NAMES[i % NAMES.length]}\${Math.floor(i / NAMES.length) + 1}\`,
        team: TEAMS[(i * 3) % TEAMS.length],
        points: 500 + ((i * 7_919) % 9_500),
        wins: (i * 31) % 120,
        streak: (i * 13) % 9,
    }));
    players[537] = { ...players[537], id: "me", name: "You" };
    return players;
};

const columns: GridColumnDef<Player>[] = [
    textColumn("name", { size: 150 }),
    textColumn("team", { size: 100 }),
    numberColumn("points", { size: 110, locale: "en-US" }),
    numberColumn("wins", { size: 90, locale: "en-US" }),
    numberColumn("streak", { size: 90, locale: "en-US" }),
];

const STYLES = { ".lb-pinned td": { fontWeight: 600 } };
const playerId = (p: Player) => p.id;
const names = (ids: readonly string[] | undefined, byId: Map<string, Player>) =>
    ids?.length ? ids.map((id) => byId.get(id)?.name ?? id).join(", ") : "None";

export default function RowPinningDemo() {
    const [rows] = useState(makePlayers);
    const [byId] = useState(() => new Map(rows.map((p) => [p.id, p])));
    const [pinning, setPinning] = useState<GridState["rowPinning"]>({ top: ["me"], bottom: [] });
    const [selection, setSelection] = useState<GridState["rowSelection"]>({});
    const selected = Object.keys(selection).filter((id) => selection[id]);

    const pin = (side: "top" | "bottom") => {
        setPinning((p) => {
            const keep = (ids: readonly string[] | undefined) =>
                (ids ?? []).filter((id) => !selected.includes(id));
            const top = keep(p.top);
            const bottom = keep(p.bottom);
            (side === "top" ? top : bottom).push(...selected);
            return { top, bottom };
        });
        setSelection({});
    };

    return (
        <>
            <GlobalStyles styles={STYLES} />
            <ControlBar>
                <Button size="small" disabled={!selected.length} onClick={() => pin("top")}>
                    Pin to top
                </Button>
                <Button size="small" disabled={!selected.length} onClick={() => pin("bottom")}>
                    Pin to bottom
                </Button>
                <Button size="small" onClick={() => setPinning({ top: [], bottom: [] })}>
                    Unpin all
                </Button>
                <ValueRow label="Top" value={names(pinning.top, byId)} />
                <ValueRow label="Bottom" value={names(pinning.bottom, byId)} />
            </ControlBar>
            <Grid
                data={rows}
                columns={columns}
                getRowId={playerId}
                rowPinning={pinning}
                onRowPinningChange={setPinning}
                rowSelection={selection}
                onRowSelectionChange={setSelection}
                pinnedRowClassName="lb-pinned"
                initialSorting={[{ id: "points", desc: true }]}
                initialPageSize={25}
                height={520}
            />
        </>
    );
}
`;export{e as default};