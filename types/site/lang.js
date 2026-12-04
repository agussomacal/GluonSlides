// ============================================================
// types/site/lang.js — The site document type: no content of its own,
// a list that ties pages (and talks) together (core/gl/doctypes.js):
//
//   .project {My project} type:site
//   .import {theme.gl}
//   .home {index.gl}
//   .section {Results}
//   .entry {method.gl} title:"How we measured"
//   .entry {results.gl}
//
// The pages stay complete files (each opens, edits and exports on its
// own); the site adds what concerns them together: one build of all of
// them, and a menu with previous / next on each exported page
// (core/site.js, export/site.js). Kept in project.site as its lines in
// order: { items: [{ kind: 'home' | 'entry', file, title } | { kind:
// 'section', name }] } (a section with no pages yet is kept). No state,
// no DOM.
// ============================================================

import { registerDocType } from '../../core/gl/doctypes.js';

export const SiteType = {
    name: 'site',
    label: 'site',
    container: 'entry', // in messages
    containers: [],
    directives: ['home', 'section', 'entry'],

    start(project) {
        project.slides = []; // nothing drawn
        project.masters = [];
        project.site = { items: [] };
    },

    directive(ctx, { kind, braceArg, params, lineNo }) {
        const items = ctx.project.site.items;
        const value = String(braceArg.value || '').trim();
        if (kind === 'section') {
            items.push({ kind: 'section', name: value }); // a bare .section ends the previous one
            return null;
        }
        if (!value) throw new Error(`Line ${lineNo}: .${kind} needs a file, e.g. .${kind} {method.gl}`);
        if (kind === 'home' && items.some(i => i.kind === 'home')) throw new Error(`Line ${lineNo}: a site has one .home`);
        const item = { kind: kind === 'home' ? 'home' : 'entry', file: value };
        if (params.title) item.title = String(params.title);
        items.push(item);
        return null;
    },

    finish() {},

    write(project, h) {
        const lines = [''];
        ((project.site && project.site.items) || []).forEach(i => {
            if (i.kind === 'section') lines.push(i.name ? `.section {${h.braceArg(i.name)}}` : '.section');
            else lines.push(`.${i.kind === 'home' ? 'home' : 'entry'} {${h.braceArg(i.file)}}${i.title ? ` title:${h.param(i.title)}` : ''}`);
        });
        return lines;
    },
};

registerDocType(SiteType);
