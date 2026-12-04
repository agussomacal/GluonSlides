// ============================================================
// ui/headless-bridge.js — Only for `gluonslides build` (backend/
// build.py), which loads it first in compile.html: the page's calls to
// Python (window.pywebview.api.*) go to the build's local server instead
// of a window (compile.js uses them), and what the page logs or
// throws goes to the build. Never loaded by the app.
// ============================================================
(function () {
    const build = window.__gluonBuild;
    if (!build) return;
    build.inflight = 0;
    build.lastActivity = Date.now();
    const realFetch = window.fetch.bind(window);
    const track = async (promise) => {
        build.inflight += 1;
        build.lastActivity = Date.now();
        try { return await promise; } finally { build.inflight -= 1; build.lastActivity = Date.now(); }
    };
    window.fetch = (...args) => track(realFetch(...args));
    const post = (path, data) => realFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    build.post = post;
    build.log = (msg) => { post('/__build/log', String(msg)).catch(() => {}); };
    const call = (name, args) => track(post(`/__build/api/${name}`, args).then(r => r.json()));
    window.pywebview = { api: Object.fromEntries(build.methods.map(m => [m, (...args) => call(m, args)])) };
    // no dialogs while building: their text goes to the log
    window.alert = (m) => build.log(`alert: ${m}`);
    window.confirm = (m) => { build.log(`confirm (answered no): ${m}`); return false; };
    window.prompt = (m) => { build.log(`prompt (answered nothing): ${m}`); return null; };
    window.addEventListener('error', (e) => build.log(`error: ${(e.error && e.error.stack) || e.message}`));
    window.addEventListener('unhandledrejection', (e) => build.log(`unhandled: ${e.reason && e.reason.message || e.reason}`));
    const consoleError = console.error.bind(console);
    console.error = (...a) => { build.log(`console.error: ${a.map(String).join(' ')}`); consoleError(...a); };
})();
