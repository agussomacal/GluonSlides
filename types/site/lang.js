// ============================================================
// types/site/lang.js — The site document type: no content of its own,
// a list that ties pages (and talks) together (core/gl/doctypes.js):
//
//   .project {My project} type:site
//   .import {theme.gl}
//   .menu place:side
//   .home {index.gl}
//   .section {Results}
//   .entry {method.gl} title:"How we measured"
//   .entry {results.gl}
//
// The pages stay complete files (each opens, edits and exports on its
// own); the site adds what concerns them together: one build of all of
// them, and a menu on each exported page (types/site/site.js, types/site/export.js,
// export/bundle.js). A section is a group of pages: a tab with a
// dropdown in the top menu, a heading in the side menu. .menu says
// where the menu goes: place:top (tabs, the default: not written),
// side (a list, with previous / next) or none. Kept in project.site:
// { menu: { place }, items: [{ kind: 'home' | 'entry', file, title } |
// { kind: 'section', name }] } (a section with no pages yet is kept).
// A title in other languages goes under its line, as a slide's name does
// (core/gl/versions.js name blocks; the site declares its .version):
//
//   .entry {method.gl} title:"How we measured"
//   	::lang:fr {Comment nous avons mesuré}
//
// item.versions; an entry without a title of its own shows its page's
// (and its page's translations). No state, no DOM.
// ============================================================

import { registerDocType, bodyText } from '../../core/gl/doctypes.js';
import { readNameBlocks, nameBlockLines } from '../../core/gl/versions.js';

export const SiteType = {
    name: 'site',
    label: 'site',
    noun: 'file',
    kind: 'site', icon: '⧉', words: ['website', 'pages', 'menu'],
    can: { preview: true, folder: true, footer: true }, // no PDF: its pages each have theirs
    keeps: ['site'], // what it holds besides the format's (its list of files)
    newFile: (name, h = {}) => ({ slides: [], site: { menu: { place: 'top' }, items: [] }, poweredBy: !!h.starter }), // made by the user: Powered by under its pages
    container: 'entry', // in messages
    containers: [],
    directives: ['menu', 'home', 'section', 'entry'],
    bodyDirectives: ['home', 'section', 'entry'], // a title in other languages under it

    start(project) {
        project.slides = []; // nothing drawn
        project.masters = [];
        project.site = { menu: { place: 'top' }, items: [] };
    },

    directive(ctx, { kind, braceArg, params, lineNo }) {
        const items = ctx.project.site.items;
        if (kind === 'menu') {
            const place = String(params.place || 'top');
            if (!['top', 'side', 'none'].includes(place)) throw new Error(`Line ${lineNo}: .menu place: is top, side or none (not ${place})`);
            ctx.project.site.menu = { place };
            return null;
        }
        const value = String(braceArg.value || '').trim();
        const names = (item) => bodyText((text) => { const v = readNameBlocks(text, lineNo + 1); if (v.length) item.versions = v; });
        if (kind === 'section') {
            const section = { kind: 'section', name: value };
            items.push(section); // a bare .section ends the previous one
            return names(section);
        }
        if (!value) throw new Error(`Line ${lineNo}: .${kind} needs a file, e.g. .${kind} {method.gl}`);
        if (kind === 'home' && items.some(i => i.kind === 'home')) throw new Error(`Line ${lineNo}: a site has one .home`);
        const item = { kind: kind === 'home' ? 'home' : 'entry', file: value };
        if (params.title) item.title = String(params.title);
        items.push(item);
        return names(item);
    },

    finish() {},

    write(project, h) {
        const lines = [''];
        const place = project.site && project.site.menu && project.site.menu.place;
        if (place && place !== 'top') lines.push(`.menu place:${place}`);
        ((project.site && project.site.items) || []).forEach(i => {
            if (i.kind === 'section') lines.push(i.name ? `.section {${h.braceArg(i.name)}}` : '.section');
            else lines.push(`.${i.kind === 'home' ? 'home' : 'entry'} {${h.braceArg(i.file)}}${i.title ? ` title:${h.param(i.title)}` : ''}`);
            if (i.versions && i.versions.length) lines.push(h.indentBody(nameBlockLines(i.versions).join('\n')));
        });
        return lines;
    },
};

registerDocType(SiteType);
