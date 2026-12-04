// ============================================================
// core/site.js — A site (types/site/): its pages in order, and the menu
// each exported page gets (siteNav): the site's name linking home, the
// sections and their pages, the page shown marked, previous and next.
// Addresses are relative to the page they are on (a page in talks/
// links ../method.html). No state, no DOM.
// ============================================================

import { resolveLinkPath } from './links.js';

/** The site's files in order: home first, then its entries (each once): [{ file, title, section, home }]. */
export function siteFiles(site) {
    const out = [];
    const seen = new Set();
    const add = (e, home = false) => {
        if (!e || !e.file || seen.has(e.file)) return;
        seen.add(e.file);
        out.push({ file: e.file, title: e.title || null, section: e.section || null, home });
    };
    if (site && site.home) add({ file: site.home }, true);
    ((site && site.entries) || []).forEach(e => add(e));
    return out;
}

/** The exported file of a site's file (method.gl -> method.html; others as they are). */
export function siteOutput(file) {
    return String(file).replace(/\.gl$/i, '.html');
}

/** Address of `to` from the page `from` (both relative to the site's folder). */
export function relativeHref(from, to) {
    const a = resolveLinkPath('', from).split('/').filter(Boolean);
    const b = resolveLinkPath('', to).split('/').filter(Boolean);
    a.pop(); // from's folder
    let i = 0;
    while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
    return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}

/**
 * The menu for file `current` of the site: { title, home, sections:
 * [{ name, entries: [{ title, href, current }] }], prev, next } (hrefs
 * from `current`). `titleOf(file)`: a page's title when the entry gives
 * none (its project's name).
 */
export function siteNav(siteProject, current, titleOf = () => null) {
    const files = siteFiles(siteProject.site);
    const title = (e) => e.title || titleOf(e.file) || e.file.replace(/^.*\//, '').replace(/\.gl$/i, '');
    const href = (e) => relativeHref(current, siteOutput(e.file));
    const sections = [];
    files.filter(e => !e.home).forEach(e => {
        let s = sections[sections.length - 1];
        if (!s || s.name !== e.section) sections.push(s = { name: e.section, entries: [] });
        s.entries.push({ title: title(e), href: href(e), current: e.file === current });
    });
    const at = files.findIndex(e => e.file === current);
    const link = (e) => (e ? { title: title(e), href: href(e) } : null);
    const homeEntry = files.find(e => e.home);
    return {
        title: siteProject.projectName || siteProject.name || 'Site',
        home: homeEntry ? { href: href(homeEntry), current: homeEntry.file === current } : null,
        sections,
        prev: at > 0 ? link(files[at - 1]) : null,
        next: at >= 0 && at < files.length - 1 ? link(files[at + 1]) : null,
    };
}

/** File `path` as a site at `folder` names it (relative: talks/talk.gl, ../other/x.gl). */
export function siteRelative(folder, path) {
    const f = resolveLinkPath('', folder).split('/').filter(Boolean);
    const p = resolveLinkPath('', path).split('/').filter(Boolean);
    let i = 0;
    while (i < f.length && i < p.length - 1 && f[i] === p[i]) i++;
    return [...f.slice(i).map(() => '..'), ...p.slice(i)].join('/');
}
