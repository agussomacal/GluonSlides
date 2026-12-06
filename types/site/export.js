// ============================================================
// types/site/export.js — A site exported (export/doctypes.js): each of its files
// (home first, then its entries) exported as when exported alone, a page
// with the site's menu (types/site/site.js siteNav), all in one folder next to
// the site's file (site.gl -> site_html/: index.html the home page, the
// others by name, types/site/site.js siteFolderFiles), the addresses between
// them rewritten to their places there (the menu, links, buttons), so the
// folder goes online or to someone as it is. Used by the build
// (compile.js: `gluonslides build site.gl --files`) and the app's Export
// HTML (a folder of files).
// ============================================================

import { siteFiles, siteOutput, siteNav, siteFolderName, siteFolderFiles } from './site.js';
import { registerDocExport, menuTitle, menuTitles } from '../../export/doctypes.js';
import { resolveLinkPath, checkLinks } from '../../core/links.js';
import { getExportHtmlString } from '../../export/html.js';

/**
 * The site's files as HTML: { folder, files: [{ file, path, html }],
 * warnings } (file: its name in the folder, path: where it is written).
 *   load(path)        a project from its .gl (with its files)
 *   prepare(p)        optional, before exporting p (fonts, data)
 *   readFile(path)    a file's text, or null (the links' check)
 *   parse(text, path) a project from a text (the links' check)
 */
export async function buildSite(site, { load, prepare = async () => {}, readFile = null, parse = null, exportOptions = {} }) {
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
    // in the menu: each file's title (its type's: a page's own title), in each language
    const titleOf = (file) => (projects.has(file) ? menuTitle(projects.get(file)) : null);
    const titlesOf = (file) => (projects.has(file) ? menuTitles(projects.get(file)) : {});
    const base = site.projectFolder || '/_/_/_/_/_/site';
    const folder = resolveLinkPath(base, siteFolderName(site));
    const names = siteFolderFiles(site.site);
    // where each file would be next to its .gl -> its name in the folder
    const moved = new Map();
    entries.forEach(e => { if (projects.has(e.file)) moved.set(resolveLinkPath(base, siteOutput(e.file)), names.get(e.file)); });
    const files = [];
    for (const e of entries) {
        const p = projects.get(e.file);
        if (!p) continue;
        await prepare(p);
        const html = await getExportHtmlString({ ...exportOptions, site: siteNav(site, e.file, titleOf, titlesOf) }, p);
        const from = resolveLinkPath(base, siteOutput(e.file)).replace(/\/[^/]*$/, '');
        const outside = new Set();
        const rewired = html.replace(/(\s(?:href|data-gl-link)=")([^"#]*)((?:#[^"]*)?)"/g, (all, attr, path, hash) => {
            if (!path || /^[a-z][\w+.-]*:|^\//i.test(path)) return all; // here, or an address outside
            const name = moved.get(resolveLinkPath(from, path.replace(/&amp;/g, '&')));
            if (name) return `${attr}${name}${hash}"`;
            if (/\.html$/i.test(path)) outside.add(path);
            return all;
        });
        outside.forEach(x => warnings.push(`${e.file}: links to ${x}, not a page of the site (not in ${siteFolderName(site)})`));
        files.push({ file: names.get(e.file), path: `${folder}/${names.get(e.file)}`, html: rewired });
        if (readFile && parse) {
            (await checkLinks(p, { readFile, parse })).forEach(w => warnings.push(`${e.file}: link: ${w}`));
        }
    }
    return { folder, files, warnings };
}

registerDocExport('site', {
    // no HTML of its own: its files each have theirs, with its menu
    files: (p) => siteFiles(p.site),
    nav: (p, file, titleOf, titlesOf) => siteNav(p, file, titleOf, titlesOf),
    folder: (p, ctx) => buildSite(p, ctx),
});
