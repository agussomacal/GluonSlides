// ============================================================
// editor/inspector/providers/site.js — The site document type's lines
// (types/site/lang.js): .home {file}, .section {Name}, .entry {file}
// title:…. A provider of the code editor, in a site only.
// ============================================================

export const siteProvider = {
    name: 'site',
    directives: (ctx) => (ctx && ctx.docType() === 'site' ? [
        { text: '.home {', displayText: '.home {index.gl}  (the home page)' },
        { text: '.section {', displayText: '.section {Name}  (the following entries)' },
        { text: '.entry {', displayText: '.entry {page.gl} title:"…"  (a page or a talk, in order)' },
    ] : []),
};
