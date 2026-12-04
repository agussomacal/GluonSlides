// ============================================================
// ui/headless.js — Only for `gluonslides build` (backend/build.py):
// once the app has started, opens the project given to the build, waits
// until nothing is loading (figures, linked data, fonts), exports it as
// File > Export HTML does, and posts the HTML back to the build.
// ============================================================

const build = window.__gluonBuild;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/** Resolves when nothing has been loading for `quietMs` (or after `maxMs`). */
async function settled(quietMs = 800, maxMs = 60000) {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
        if (build.inflight === 0 && Date.now() - build.lastActivity >= quietMs) return;
        await sleep(100);
    }
}

async function run() {
    while (!window.gluonStarted) await sleep(50);
    await settled(300);
    const { openProjectByPath } = await import('./project.js');
    await openProjectByPath(build.path);
    const { state } = await import('../core/state.js');
    if (!state.projectPath) throw new Error(`could not open ${build.path}`);
    await settled();
    const { getExportHtmlString } = await import('../export/html.js');
    const html = await getExportHtmlString();
    const warnings = [];
    const { fontExportWarning } = await import('../core/fonts.js');
    const { missingCitationKeys } = await import('../core/citations.js');
    const fonts = fontExportWarning();
    if (fonts) warnings.push(`fonts: ${fonts}`);
    const missing = missingCitationKeys();
    if (missing.length) warnings.push(`citations not in the bibliography: ${missing.join(', ')}`);
    await build.post('/__build/result', { html, warnings });
}

if (build) run().catch(e => build.post('/__build/error', e && e.stack || String(e)));
