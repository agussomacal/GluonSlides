// ============================================================
// core/links.js — Links: an object's link:… parameter (any element) and
// the links in its text ([words](target), Markdown). A target is
//
//   method.gl            another file (a page, a deck): method.html exported
//   method.gl#results    a place in it: the object named "results"
//   #results             a place in this file
//   https://…            an address outside (also mailto:)
//
// parseLink / exportHref say what a target is and where the exported
// file points; projectLinks lists a project's; checkLinks (the build)
// finds those leading nowhere.
// ============================================================

import { elementTexts } from './citations.js';
import { forEachElementDeep } from './state.js';
import { placeName } from './gl/doctypes.js';

/** What a target is: { kind: 'url' | 'file' | 'anchor', file, anchor } (null: empty). */
export function parseLink(target) {
    const t = String(target ?? '').trim();
    if (!t) return null;
    if (/^[a-z][\w+.-]*:/i.test(t)) return { kind: 'url', url: t, file: null, anchor: null };
    const hash = t.indexOf('#');
    const file = hash >= 0 ? t.slice(0, hash) : t;
    const anchor = hash >= 0 ? decodeURIComponent(t.slice(hash + 1)) : null;
    if (!file) return { kind: 'anchor', file: null, anchor };
    return { kind: 'file', file, anchor };
}

/** Where the exported HTML points: a .gl file's .html, the rest as written. */
export function exportHref(target) {
    const l = parseLink(target);
    if (!l) return '';
    if (l.kind !== 'file') return String(target).trim();
    const file = l.file.replace(/\.gl$/i, '.html');
    return l.anchor ? `${file}#${encodeURIComponent(l.anchor)}` : file;
}

/** File `path` as named from folder `folder`: how a file there links to it (talks/talk.gl, ../other/x.gl). */
export function relativePath(folder, path) {
    const f = resolveLinkPath('', folder).split('/').filter(Boolean);
    const p = resolveLinkPath('', path).split('/').filter(Boolean);
    let i = 0;
    while (i < f.length && i < p.length - 1 && f[i] === p[i]) i++;
    return [...f.slice(i).map(() => '..'), ...p.slice(i)].join('/');
}

/** A file target's path from the folder of the file that links it (a/../b.gl -> b.gl). */
export function resolveLinkPath(folder, file) {
    const parts = `${folder || ''}/${file}`.replace(/\\/g, '/').split('/');
    const out = [];
    parts.forEach((part, i) => {
        if (part === '..') { if (out.length > 1 || (out.length === 1 && out[0] !== '')) out.pop(); }
        else if (part !== '.' && !(part === '' && i > 0)) out.push(part);
    });
    return out.join('/') || '/';
}

const MD_LINK = /\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;

/** The targets of the Markdown links in a text (not images). */
export function textLinks(text) {
    const out = [];
    for (const m of String(text ?? '').matchAll(MD_LINK)) {
        if (m.index > 0 && text[m.index - 1] === '!') continue; // ![](figure.png)
        out.push(m[1]);
    }
    return out;
}

/** Every link in project p: [{ target, page, where }] (page: index of the slide / page; where: for messages). */
export function projectLinks(p) {
    const out = [];
    (p.slides || []).forEach((page, i) => {
        const where = placeName(p.docType, i, page.title);
        forEachElementDeep(page.elements, el => { if (el.link) out.push({ target: el.link, page: i, where }); });
        (page.elements || []).forEach(el => elementTexts(el, new Set(), [], p).forEach(text => {
            textLinks(text).forEach(target => out.push({ target, page: i, where }));
        }));
    });
    return out;
}

/** The names of project p's objects (the places a link can go to). */
export function objectNames(p) {
    const names = new Set();
    [...(p.slides || []), ...(p.masters || [])].forEach(page => forEachElementDeep(page.elements, el => { if (el.name) names.add(String(el.name)); }));
    return names;
}

/** Where object `name` is in project p: { page, index } (index: the top-level object holding it), or null. */
export function findNamed(p, name) {
    for (let page = 0; page < (p.slides || []).length; page++) {
        const els = p.slides[page].elements || [];
        for (let index = 0; index < els.length; index++) {
            let found = false;
            forEachElementDeep([els[index]], el => { if (String(el.name || '') === name) found = true; });
            if (found) return { page, index };
        }
    }
    return null;
}

/**
 * The links of project p that lead nowhere: a file that isn't there, a
 * place no object is named. `readFile(path)` gives a file's text (or
 * null); `parse(text, path)` a project from it. Messages, for the build.
 */
export async function checkLinks(p, { readFile, parse }) {
    const problems = [];
    const files = new Map();
    const namesIn = async (file) => {
        const path = resolveLinkPath(p.projectFolder, file);
        if (!files.has(path)) {
            const text = await readFile(path);
            let names = null;
            if (text !== null && text !== undefined) {
                try { names = /\.gl$/i.test(file) ? objectNames(parse(text, path)) : new Set(); } catch (e) { names = new Set(); }
            }
            files.set(path, names);
        }
        return files.get(path);
    };
    const own = objectNames(p);
    for (const { target, where } of projectLinks(p)) {
        const l = parseLink(target);
        if (!l || l.kind === 'url') continue;
        if (l.kind === 'anchor') {
            if (l.anchor && !own.has(l.anchor)) problems.push(`${where}: link to #${l.anchor}: no object is named "${l.anchor}"`);
            continue;
        }
        const names = await namesIn(l.file);
        if (!names) problems.push(`${where}: link to ${l.file}: no such file`);
        else if (l.anchor && /\.gl$/i.test(l.file) && !names.has(l.anchor)) problems.push(`${where}: link to ${target}: ${l.file} has no object named "${l.anchor}"`);
    }
    return problems;
}
