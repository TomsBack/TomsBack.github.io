self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
    const req = e.request;
    if (req.cache === "only-if-cached" && req.mode !== "same-origin") return;
    if (new URL(req.url).origin !== self.location.origin) return;
    e.respondWith(
        fetch(req).then((res) => {
            if (res.status === 0) return res;
            const headers = new Headers(res.headers);
            headers.set("Cross-Origin-Opener-Policy", "same-origin");
            headers.set("Cross-Origin-Embedder-Policy", "require-corp");
            headers.set("Cross-Origin-Resource-Policy", "same-origin");
            const empty = res.status === 204 || res.status === 304;
            return new Response(empty ? null : res.body, {
                status: res.status,
                statusText: res.statusText,
                headers,
            });
        }),
    );
});
