// ============================================================
// export/site.js — A site (types/site/) exported: each of its files
// (home first, then its entries) exported as when exported alone, a page
// with the site's menu and previous / next (core/site.js siteNav), each
// next to its .gl (method.gl -> method.html). Used by the build
// (compile.js: `gluonslides build site.gl`) and the app's Export HTML.
// ============================================================

import { siteFiles, siteOutput, siteNav } from '../core/site.js';
import { resolveLinkPath, checkLinks } from '../core/links.js';
import { getExportHtmlString } from './html.js';

/**
 * The site's files as HTML: { files: [{ file, path, html }], warnings }.
 *   load(path)        a project from its .gl (with its files)
 *   prepare(p)        optional, before exporting p (fonts, data)
 *   readFile(path)    a file's text, or null (the links' check)
 *   parse(text, path) a project from a text (the links' check)
 */
export async function buildSite(site, { load, prepare = async () => {}, readFile = null, parse = null }) {
    const warnings = [];
    const entries = siteFiles(site.site);
    if (!entries.length) warnings.push('the site lists no pages (.home, .entry)');
    // all read first: the menu shows their titles
    const projects = new Map();
    for (const e of entries) {
        if (!/\.gl$/i.test(e.file)) { warnings.push(`${e.file}: not a .gl file, left as it is`); continue; }
        const path = resolveLinkPath(site.projectFolder, e.file);
        try {
            projects.set(e.file, await load(path));
        } catch (err) {
            warnings.push(`${e.file}: ${err.message || err}`);
        }
    }
    const titleOf = (file) => {
        const p = projects.get(file);
        return p ? (p.docType === 'page' && p.slides[0] && p.slides[0].title) || p.projectName || null : null;
    };
    const files = [];
    for (const e of entries) {
        const p = projects.get(e.file);
        if (!p) continue;
        await prepare(p);
        const html = await getExportHtmlString({ site: siteNav(site, e.file, titleOf) }, p);
        files.push({ file: siteOutput(e.file), path: resolveLinkPath(site.projectFolder, siteOutput(e.file)), html });
        if (readFile && parse) {
            (await checkLinks(p, { readFile, parse })).forEach(w => warnings.push(`${e.file}: link: ${w}`));
        }
    }
    return { files, warnings };
}
