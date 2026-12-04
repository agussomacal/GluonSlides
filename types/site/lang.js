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
// (core/site.js, export/site.js). Kept in project.site:
// { home, entries: [{ file, title, section }] }. No state, no DOM.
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
        project.site = { home: null, entries: [] };
    },

    directive(ctx, { kind, braceArg, params, lineNo }) {
        const site = ctx.project.site;
        const file = String(braceArg.value || '').trim();
        if (kind === 'section') {
            ctx.siteSection = file || null; // the following entries
            return null;
        }
        if (!file) throw new Error(`Line ${lineNo}: .${kind} needs a file, e.g. .${kind} {method.gl}`);
        if (kind === 'home') {
            site.home = file;
            return null;
        }
        // .entry {file} title:…
        const entry = { file };
        if (params.title) entry.title = String(params.title);
        if (ctx.siteSection) entry.section = ctx.siteSection;
        site.entries.push(entry);
        return null;
    },

    finish() {},

    write(project, h) {
        const site = project.site || { home: null, entries: [] };
        const lines = [''];
        if (site.home) lines.push(`.home {${h.braceArg(site.home)}}`);
        let section = null;
        (site.entries || []).forEach(e => {
            if ((e.section || null) !== section) {
                section = e.section || null;
                lines.push(section ? `.section {${h.braceArg(section)}}` : '.section');
            }
            lines.push(`.entry {${h.braceArg(e.file)}}${e.title ? ` title:${h.param(e.title)}` : ''}`);
        });
        return lines;
    },
};

registerDocType(SiteType);
