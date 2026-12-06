// ============================================================
// core/site.js — A site (types/site/): its pages in order, and the menu
// each exported page gets (siteNav): the site's name linking home, the
// sections and their pages, the page shown marked, previous and next.
// Addresses are relative to the page they are on (a page in talks/
// links ../method.html). No state, no DOM.
// ============================================================

import { resolveLinkPath } from './links.js';

/** A name's translations (its ::lang:… {Title} blocks): { fr: 'Comment…' }. */
export function langTitles(holder) {
    const out = {};
    ((holder && holder.versions) || []).forEach(b => { if (b.name === 'lang' && b.params && b.params.title !== undefined) out[b.value] = b.params.title; });
    return out;
}

/** The site's files in order: home first, then its entries (each once): [{ file, title, section, home }]. */
export function siteFiles(site) {
    const out = [];
    const seen = new Set();
    let section = null;
    let sectionNames = {};
    let home = null;
    ((site && site.items) || []).forEach(i => {
        if (i.kind === 'section') { section = i.name || null; sectionNames = langTitles(i); return; }
        if (!i.file || seen.has(i.file)) return;
        seen.add(i.file);
        const e = { file: i.file, title: i.title || null, titles: langTitles(i), section: i.kind === 'home' ? null : section, sectionNames: i.kind === 'home' ? {} : sectionNames, home: i.kind === 'home' };
        if (e.home) home = e; else out.push(e);
    });
    return home ? [home, ...out] : out;
}

// ---------- Editing a site's list (the editor: types/site/editor/) ----------

/** Indexes an item at `index` moves with: a section, its pages up to the next section; else itself. */
export function itemBlock(site, index) {
    const items = site.items;
    if (!items[index]) return [];
    if (items[index].kind !== 'section') return [index];
    let end = index + 1;
    while (end < items.length && items[end].kind !== 'section') end++;
    return Array.from({ length: end - index }, (_, k) => index + k);
}

/** Moves the item at `from` (a section with its pages) to before the item now at `to` (items.length: the end). */
export function moveItem(site, from, to) {
    const block = itemBlock(site, from);
    if (!block.length || (to > block[0] && to <= block[block.length - 1] + 1)) return false;
    const moved = site.items.splice(block[0], block.length);
    const at = to > block[0] ? to - block.length : to;
    site.items.splice(at, 0, ...moved);
    return true;
}

/** Item `index` becomes the home page (the previous one an entry where it is). */
export function setHome(site, index) {
    const item = site.items[index];
    if (!item || item.kind === 'section') return false;
    site.items.forEach(i => { if (i.kind === 'home') i.kind = 'entry'; });
    item.kind = 'home';
    return true;
}

/** The section item `index` is in (the name, '' for none). */
export function sectionAt(site, index) {
    for (let k = index - 1; k >= 0; k--) if (site.items[k].kind === 'section') return site.items[k].name || '';
    return '';
}

/** Moves item `index` to the end of section `name` ('': before the first section). */
export function moveToSection(site, index, name) {
    const items = site.items;
    if (!items[index] || items[index].kind === 'section') return false;
    if (!name) {
        const first = items.findIndex(i => i.kind === 'section');
        return moveItem(site, index, first < 0 ? items.length : first);
    }
    const start = items.findIndex(i => i.kind === 'section' && i.name === name);
    if (start < 0) return false;
    const block = itemBlock(site, start);
    return moveItem(site, index, block[block.length - 1] + 1);
}

/** The section names, in order. */
export function sectionNames(site) {
    return ((site && site.items) || []).filter(i => i.kind === 'section' && i.name).map(i => i.name);
}

/** The exported file of a site's file (method.gl -> method.html; others as they are). */
export function siteOutput(file) {
    return String(file).replace(/\.gl$/i, '.html');
}

/**
 * The folder a site is exported to (a folder of files): named after the
 * site's file (site.gl -> site_html), next to it.
 */
export function siteFolderName(siteProject) {
    const file = String(siteProject.projectPath || '').split(/[/\\]/).pop();
    const stem = /\.gl$/i.test(file) ? file.replace(/\.gl$/i, '') : (siteProject.projectName || 'site').replace(/[\s\\/:*?"<>|]+/g, '_');
    return `${stem}_html`;
}

/**
 * Each file of the site in its export folder, all side by side: the home
 * page index.html, the others by their name (talks/talk.gl -> talk.html;
 * a name taken twice: talk-2.html). Map: file -> name.
 */
export function siteFolderFiles(site) {
    const names = new Map();
    const taken = new Set();
    const files = siteFiles(site);
    const ordered = [...files.filter(e => e.home), ...files.filter(e => !e.home)];
    ordered.forEach(e => {
        const base = e.home ? 'index' : siteOutput(e.file).replace(/^.*\//, '').replace(/\.html$/i, '');
        let name = `${base}.html`;
        for (let k = 2; taken.has(name.toLowerCase()); k++) name = `${base}-${k}.html`;
        taken.add(name.toLowerCase());
        names.set(e.file, name);
    });
    return names;
}

/**
 * Address of `to` from the page `from` (both relative to the site's folder
 * `base`, and either may lie outside it: ../Page/Page.html). Without the
 * folder a stand-in deep enough for every ../ is used.
 */
export function relativeHref(from, to, base = null) {
    const ups = (s) => String(s).replace(/\\/g, '/').split('/').filter(x => x === '..').length;
    const root = base || '/' + '_/'.repeat(ups(from) + ups(to) + 1);
    const fromPath = resolveLinkPath(root, from);
    return siteRelative(fromPath.replace(/\/[^/]*$/, '') || '/', resolveLinkPath(root, to));
}

/** Where the site's menu goes (.menu place:…): top (tabs, the default), side (a list, with previous / next) or none. */
export const MENU_PLACES = ['top', 'side', 'none'];
export function menuPlace(site) {
    const place = site && site.menu && site.menu.place;
    return MENU_PLACES.includes(place) ? place : 'top';
}

/**
 * The menu for file `current` of the site: { title, home, place, tabs,
 * sections, prev, next } (hrefs from `current`).
 *   tabs      the top menu: a page outside a group is a tab ({ title,
 *             href, current }); a group of two or more pages a dropdown
 *             ({ title: its name, entries, current }); a group of one
 *             page a tab with the group's name
 *   sections  the side menu: [{ name, entries: [{ title, href, current }] }]
 *   prev, next  only with the side menu (it reads in order)
 * `titleOf(file)`: a page's title when the entry gives none (its
 * project's name); `titlesOf(file)` its translations ({ fr: … }). Each
 * title comes with `titles` (a section with `names`): its translations,
 * which the exported page shows in the reader's language.
 */
export function siteNav(siteProject, current, titleOf = () => null, titlesOf = () => ({})) {
    const files = siteFiles(siteProject.site);
    const title = (e) => e.title || titleOf(e.file) || e.file.replace(/^.*\//, '').replace(/\.gl$/i, '');
    // its title in other languages: the entry's own; an entry without a title, its page's too
    const titles = (e) => (e.title ? { ...e.titles } : { ...(titlesOf(e.file) || {}), ...e.titles });
    const href = (e) => relativeHref(current, siteOutput(e.file), siteProject.projectFolder || null);
    const sections = [];
    files.filter(e => !e.home).forEach(e => {
        let s = sections[sections.length - 1];
        if (!s || s.name !== e.section) sections.push(s = { name: e.section, names: e.sectionNames || {}, entries: [] });
        s.entries.push({ title: title(e), titles: titles(e), href: href(e), current: e.file === current });
    });
    const at = files.findIndex(e => e.file === current);
    const link = (e) => (e ? { title: title(e), titles: titles(e), href: href(e) } : null);
    const homeEntry = files.find(e => e.home);
    const place = menuPlace(siteProject.site);
    const tabs = [];
    sections.forEach(s => {
        if (!s.name) { tabs.push(...s.entries); return; }
        if (s.entries.length === 1) tabs.push({ ...s.entries[0], title: s.name, titles: s.names, page: s.entries[0].title });
        else tabs.push({ title: s.name, titles: s.names, entries: s.entries, current: s.entries.some(e => e.current) });
    });
    const inOrder = place === 'side';
    return {
        title: siteProject.projectName || siteProject.name || 'Site',
        home: homeEntry ? { href: href(homeEntry), current: homeEntry.file === current } : null,
        place,
        tabs,
        sections,
        prev: inOrder && at > 0 ? link(files[at - 1]) : null,
        next: inOrder && at >= 0 && at < files.length - 1 ? link(files[at + 1]) : null,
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
