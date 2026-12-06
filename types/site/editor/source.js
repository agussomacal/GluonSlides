// ============================================================
// types/site/editor/source.js — The site type's lines in the source
// view (types/site/lang.js): .home {file}, .section {Name}, .entry
// {file} title:…. Its editor's `source` part (editor/docEditor.js).
// ============================================================

export const source = {
    directives: () => [
        { text: '.home {', displayText: '.home {index.gl}  (the home page)' },
        { text: '.section {', displayText: '.section {Name}  (the following entries)' },
        { text: '.entry {', displayText: '.entry {page.gl} title:"…"  (a page or a talk, in order)' },
    ],
};
