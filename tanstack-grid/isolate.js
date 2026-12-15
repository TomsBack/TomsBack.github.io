// GitHub Pages cannot send COOP/COEP, so a service worker adds them and the page reloads once.
(() => {
    const KEY = "tg-isolate-reloaded";
    if (globalThis.crossOriginIsolated) return sessionStorage.removeItem(KEY);
    if (!isSecureContext || !navigator.serviceWorker || sessionStorage.getItem(KEY)) return;
    navigator.serviceWorker
        .register("/tanstack-grid/isolate-sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then(() => {
            sessionStorage.setItem(KEY, "1");
            location.reload();
        })
        .catch(() => {});
})();
