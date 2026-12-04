// ============================================================
// compile.js — A project to HTML without the editor: what
// compile.html runs for `gluonslides build` (backend/build.py). It loads
// only the model (core/), the elements' languages and drawing
// (elements/drawing.js) and the export: the project is built as an
// object (core/project.js), drawn and exported, as File > Export HTML
// exports it in the app.
// ============================================================

// the model first, as main.js does (its modules import each other: state.js starts them)
import { pyApi } from './core/state.js';
import './types/index.js'; // the document types (.project … type:slides)
import './elements/drawing.js';
import { loadLayoutLibraries } from './core/layouts.js';
import { loadProject, projectFromText } from './core/project.js';
import { checkLinks } from './core/links.js';
import { whenDataLoaded } from './core/plotData.js';
import { installFontFaces, fontExportWarning } from './core/fonts.js';
import { missingCitationKeys } from './core/citations.js';
import { getExportHtmlString } from './export/html.js';

/** The page's fonts loaded (built-in, the project's, KaTeX's): text is measured as it will show. */
async function fontsLoaded() {
    if (!document.fonts) return;
    await Promise.all([...document.fonts].map(f => f.load().catch(() => null)));
    await document.fonts.ready;
}

/**
 * The project in .gl file `path` as one HTML file: { html, warnings }.
 * `api`: the app's file API (window.pywebview.api; the build's bridge).
 */
export async function compileProject(path, api = pyApi(), options = {}) {
    await loadLayoutLibraries(api); // the app's layouts and the user's
    // linked figures, tables and data files follow their originals first, as in the app
    const p = await loadProject(path, api, { refresh: true });
    installFontFaces(p);
    await fontsLoaded();
    // drawn once to start reading the plots' data files, then with them
    await getExportHtmlString(options, p);
    await whenDataLoaded();
    const html = await getExportHtmlString(options, p);
    const warnings = [];
    const fonts = fontExportWarning();
    if (fonts) warnings.push(`fonts: ${fonts}`);
    const missing = missingCitationKeys(p);
    if (missing.length) warnings.push(`citations not in the bibliography: ${missing.join(', ')}`);
    // links to files that aren't there, to places no object is named (core/links.js)
    const broken = await checkLinks(p, {
        readFile: async (file) => {
            const cut = file.lastIndexOf('/');
            try {
                const res = await api.load_text_file(file.slice(0, cut) || '/', file.slice(cut + 1));
                return res && res.success ? res.content : null;
            } catch (e) { return null; }
        },
        parse: (text, file) => projectFromText(text, { path: file }),
    });
    broken.forEach(w => warnings.push(`link: ${w}`));
    return { html, warnings };
}

// Started by the build (window.__gluonBuild, ui/headless-bridge.js): compile its project and post the result.
const build = window.__gluonBuild;
if (build) {
    compileProject(build.path)
        .then(result => build.post('/__build/result', result))
        .catch(e => build.post('/__build/error', (e && e.stack) || String(e)));
}
