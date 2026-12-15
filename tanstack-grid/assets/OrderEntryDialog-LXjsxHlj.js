var e=`import {
    Alert,
    Autocomplete,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { useMemo, useState, type JSX } from "react";

import type { AtlasNotice } from "../../contract";
import { CUSTOMER_COUNT, customer, WAREHOUSES, type Customer } from "../../data/entities";
import { channelOptions } from "./columns";
import { linesTotal, orderNumber, PRIORITIES, type Order, type OrderLine } from "./data/orderModel";
import { addOrder } from "./data/ordersStore";
import type { OrdersWords } from "./i18n";
import LinesGrid, { BLANK, blankLine } from "./LinesGrid";

const OPTIONS_MAX = 12;
// Name search reads customers from the first one: enough to find several of any name.
const NAME_SCAN = 20_000;

/** Customers matching what was typed: a number (or C0001234) by id and prefix, else by name. */
export function findCustomers(text: string): Customer[] {
    const query = text.trim();
    if (!query) return [];
    const code = /^c?\\s*0*(\\d{1,7})$/i.exec(query);
    if (code) {
        const id = Number(code[1]);
        const out: Customer[] = [];
        if (id < CUSTOMER_COUNT) out.push(customer(id));
        for (
            let k = id * 10;
            k < id * 10 + 10 && k < CUSTOMER_COUNT && out.length < OPTIONS_MAX;
            k++
        )
            if (k !== id) out.push(customer(k));
        return out;
    }
    if (query.length < 2) return [];
    const lower = query.toLowerCase();
    const out: Customer[] = [];
    for (let id = 0; id < NAME_SCAN && out.length < OPTIONS_MAX; id++) {
        const c = customer(id);
        if (c.name.toLowerCase().includes(lower) || c.company?.toLowerCase().includes(lower))
            out.push(c);
    }
    return out;
}

interface Props {
    words: OrdersWords;
    initial: { customerId: number; lines: readonly OrderLine[] } | null;
    onClose: () => void;
    onPlaced: (order: Order) => void;
    notify: (notice: AtlasNotice) => void;
}

/** A new order: a customer, how it ships, and lines typed like a spreadsheet. */
export default function OrderEntryDialog({
    words,
    initial,
    onClose,
    onPlaced,
    notify,
}: Props): JSX.Element {
    const { t } = words;
    const theme = useTheme();
    const phone = useMediaQuery(theme.breakpoints.down("sm"));
    const [picked, setPicked] = useState<Customer | null>(() =>
        initial ? customer(initial.customerId) : null,
    );
    const [input, setInput] = useState("");
    const [channel, setChannel] = useState("Web");
    const [priority, setPriority] = useState<Order["priority"]>("Standard");
    const [warehouse, setWarehouse] = useState<string | null>(null);
    const [paid, setPaid] = useState(false);
    const [lines, setLines] = useState<OrderLine[]>(() => [
        ...(initial?.lines.map((l, k) => ({ ...l, lineId: \`copy-\${k}\` })) ?? []),
        blankLine("first"),
    ]);
    const [placing, setPlacing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const options = useMemo(() => findCustomers(input), [input]);
    const regional = useMemo(
        () => WAREHOUSES.filter((w) => !picked || w.region === picked.region),
        [picked],
    );
    const shipFrom = warehouse ?? regional[0]?.name ?? WAREHOUSES[0].name;
    const real = lines.filter((l) => l.productId !== BLANK);
    const units = real.reduce((s, l) => s + l.quantity, 0);

    const place = async () => {
        if (!picked) return setError(t.needCustomer);
        if (real.length === 0) return setError(t.needLines);
        if (
            real.some(
                (l) => !(l.quantity >= 1 && l.quantity <= 999) || l.discount < 0 || l.discount > 30,
            )
        )
            return setError(t.needValidLines);
        setError(null);
        setPlacing(true);
        try {
            const order = await addOrder({
                customerId: picked.id,
                channel,
                priority,
                warehouse: shipFrom,
                lines: real,
                paid,
            });
            notify({
                text: words.f("orderPlaced", { number: orderNumber(order.id) }),
                tone: "success",
            });
            onPlaced(order);
        } catch (err) {
            setError((err as Error).message);
            setPlacing(false);
        }
    };

    return (
        <Dialog open onClose={onClose} fullScreen={phone} fullWidth maxWidth="md">
            <DialogTitle>{t.entryTitle}</DialogTitle>
            <DialogContent dividers>
                <Stack useFlexGap sx={{ gap: 2 }}>
                    <Autocomplete
                        value={picked}
                        onChange={(_, next) => {
                            setPicked(next);
                            setWarehouse(null);
                        }}
                        inputValue={input}
                        onInputChange={(_, next) => setInput(next)}
                        options={
                            picked && !options.some((o) => o.id === picked.id)
                                ? [picked, ...options]
                                : options
                        }
                        filterOptions={(o) => o}
                        getOptionLabel={(c) => \`\${c.name}, \${c.code}\`}
                        isOptionEqualToValue={(a, b) => a.id === b.id}
                        renderOption={({ key, ...props }, c) => (
                            <li key={key} {...props}>
                                <Box>
                                    <Typography variant="body2">{\`\${c.name}, \${c.code}\`}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {[c.company, words.v(c.segment), words.v(c.country)]
                                            .filter(Boolean)
                                            .join(", ")}
                                    </Typography>
                                </Box>
                            </li>
                        )}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                // oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog opens to type this field
                                autoFocus
                                label={t.customerPick}
                                placeholder={t.customerSearch}
                            />
                        )}
                    />
                    <Stack direction={{ xs: "column", sm: "row" }} useFlexGap sx={{ gap: 2 }}>
                        <TextField
                            select
                            fullWidth
                            label={t.channel}
                            value={channel}
                            onChange={(e) => setChannel(e.target.value)}
                        >
                            {channelOptions(words).map((o) => (
                                <MenuItem key={o.value} value={o.value}>
                                    {o.label}
                                </MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            select
                            fullWidth
                            label={t.priority}
                            value={priority}
                            onChange={(e) => setPriority(e.target.value as Order["priority"])}
                        >
                            {PRIORITIES.map((p) => (
                                <MenuItem key={p} value={p}>
                                    {words.v(p)}
                                </MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            select
                            fullWidth
                            label={t.warehouse}
                            value={shipFrom}
                            onChange={(e) => setWarehouse(e.target.value)}
                            slotProps={{ select: { renderValue: (name) => String(name) } }}
                        >
                            {WAREHOUSES.map((w) => (
                                <MenuItem key={w.id} value={w.name}>
                                    {\`\${w.name}, \${words.v(w.country)}\`}
                                </MenuItem>
                            ))}
                        </TextField>
                        <FormControlLabel
                            control={<Switch checked={paid} onChange={(_, on) => setPaid(on)} />}
                            label={t.prepaid}
                            sx={{ flex: "none" }}
                        />
                    </Stack>
                    <Box>
                        <Typography variant="caption" color="text.secondary">
                            {\`\${t.lines}: \${t.entryLinesHint}\`}
                        </Typography>
                        <LinesGrid
                            lines={lines}
                            onChange={setLines}
                            words={words}
                            growing
                            height={300}
                        />
                    </Box>
                    <Stack direction="row" useFlexGap sx={{ gap: 3, justifyContent: "flex-end" }}>
                        <Typography variant="body2">{\`\${t.entryUnits}: \${words.int.format(units)}\`}</Typography>
                        <Typography variant="subtitle1" component="p">
                            {\`\${t.entryTotal}: \${words.money.format(linesTotal(real))}\`}
                        </Typography>
                    </Stack>
                    {error && <Alert severity="warning">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t.cancel}</Button>
                <Button variant="contained" onClick={() => void place()} disabled={placing}>
                    {t.placeOrder}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
`;export{e as default};