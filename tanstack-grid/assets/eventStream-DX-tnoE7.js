var e=`import type { GridPushTransport } from "../../../index";

/**
 * Server-Sent Events read through \`fetch\` (a stream body), one \`handlers.message\` per \`data:\`
 * event. \`eventSourceTransport(url)\` does the same with the browser's \`EventSource\`; this one
 * also takes a \`fetch\` stand-in, such as the demo's pretend server.
 */
export const fetchEventStream =
    (url: string, fetcher: typeof fetch): GridPushTransport =>
    (handlers) => {
        const abort = new AbortController();
        const read = async () => {
            const response = await fetcher(url, {
                signal: abort.signal,
                headers: { Accept: "text/event-stream" },
            });
            if (!response.ok || !response.body) throw new Error(\`HTTP \${response.status}\`);
            handlers.open();
            const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
            let buffer = "";
            for (;;) {
                const { value, done } = await reader.read();
                if (done) return;
                buffer += value;
                let end = buffer.indexOf("\\n\\n");
                while (end >= 0) {
                    const data = buffer
                        .slice(0, end)
                        .split("\\n")
                        .filter((line) => line.startsWith("data:"))
                        .map((line) => line.slice(5).trimStart())
                        .join("\\n");
                    buffer = buffer.slice(end + 2);
                    if (data) handlers.message(data);
                    end = buffer.indexOf("\\n\\n");
                }
            }
        };
        // The stream ended or failed: the channel reconnects. A close of our own reports nothing.
        const ended = (error?: unknown) => {
            if (!abort.signal.aborted) handlers.close(error);
        };
        read().then(() => ended(), ended);
        return () => abort.abort();
    };
`;export{e as default};