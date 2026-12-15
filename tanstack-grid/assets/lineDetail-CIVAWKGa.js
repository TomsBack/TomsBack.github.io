var e=`import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import FilterAltIcon from "@mui/icons-material/FilterAlt";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import { Box, Button, Stack } from "@mui/material";
import { useMemo, useState, type JSX } from "react";

import { lineDetails, type LogLine } from "./logData";

/** A line as JSON, with copy, surrounding lines and its trace. */
export function LineDetail({
    line,
    onAround,
    onTrace,
}: {
    line: LogLine;
    onAround: (line: LogLine) => void;
    onTrace: (trace: number) => void;
}): JSX.Element {
    const json = useMemo(() => JSON.stringify(lineDetails(line), null, 2), [line]);
    const [copied, setCopied] = useState<number | null>(null);
    return (
        <Box
            component="section"
            className="log-detail"
            aria-label="Line details"
            sx={{ display: "flex", gap: 2, p: 1.5, alignItems: "start", height: "100%" }}
        >
            <Box
                component="pre"
                aria-label="Line as JSON"
                sx={{
                    m: 0,
                    flex: 1,
                    p: 1.5,
                    fontFamily: "monospace",
                    fontSize: 12.5,
                    lineHeight: 1.5,
                    borderRadius: 1,
                    bgcolor: "action.hover",
                    overflow: "auto",
                    height: "100%",
                    boxSizing: "border-box",
                }}
            >
                {json}
            </Box>
            <Stack sx={{ gap: 1, minWidth: 200 }}>
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ContentCopyIcon />}
                    onClick={() =>
                        void navigator.clipboard
                            ?.writeText(json)
                            .then(() => setCopied(line.id))
                            .catch(() => {})
                    }
                >
                    {copied === line.id ? "Copied" : "Copy JSON"}
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<UnfoldMoreIcon />}
                    onClick={() => onAround(line)}
                >
                    Surrounding lines
                </Button>
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<FilterAltIcon />}
                    onClick={() => onTrace(line.trace)}
                >
                    This trace only
                </Button>
            </Stack>
        </Box>
    );
}
`;export{e as default};