// ============================================================
// core/gl/doctypes.js — Document types: what kind of document a .gl
// file is (`.project {Name} type:slides`). The language itself (the
// header, variables, palette, styles, defaults, macros, layouts and the
// elements) is the same for every type; a type adds the directives that
// hold the elements (for slides: .master, .section, .slide, .notes) and
// says how they are read and written. core/gl/glformat.js asks the type
// of each file; types/<name>/lang.js define them (types/index.js
// registers them). No state, no DOM.
//
// DOCUMENT TYPE CONTRACT — registerDocType({
//   name           'slides' (written in the file), aliases: ['slide']
//   label          for messages ("slides")
//   directives     the words it adds: ['master', 'section', 'slide', 'notes']
//   containers     those of them that hold elements (with an id:):
//                  ['slide', 'master'] (the source view finds them)
//   bodyDirectives those of them followed by an indented text: ['notes']
//   start(project) adds its own empty containers to a project being read
//   directive(ctx, d)  reads one of its directives d = { kind, braceArg,
//                  params, lineNo }; returns null, or what owns the
//                  indented lines that follow: an element, or
//                  bodyText(fn) (fn gets the lines as one text).
//                  ctx.container is where the next .element lines go
//                  (set it; null: none), ctx.project the project.
//   finish(project, lines)  checks the result (throws a readable error)
//   write(project, h)  its lines, after the header and the language's
//                  own blocks; h has the format's helpers (elements,
//                  braceArg, param, indentBody, withGlueSizes)
//   size(project)  optional: a size that follows the content, { height }
//                  (a page: down to its lowest object); kept in the
//                  project's slideHeight (core/state.js applyDocumentSize)
//
// What the rest of the app asks a type instead of testing its name:
//   noun           what one of its pages is called in messages ('slide')
//   kind, icon, words  what a file of it is called ('presentation': New
//                  presentation, a presentation), its icon, other words
//                  for it (the search box)
//   onePage        one page per file, whose title is the file's (a page)
//   can            what it does: { present (full screen, click by click),
//                  preview (▶ Preview, as exported), pdf, folder (Export
//                  HTML asks: one file or a folder of files), reflow
//                  (laid out again on a phone), footer (Powered by
//                  under the exported page: Project settings) }
//   newFile(name, h)  a new file's own data: { slides, slideWidth, site… };
//                  h.starter: one the user makes (New), with what the
//                  type starts one with; h.builtinInstance(name, w, h):
//                  an instance of a macro of the app's, centred
//                  (core/builtinMacros.js)
//   keeps          the project's keys it holds besides the format's
//                  (a site: ['site'], its list of files)
// })
// ============================================================

const TYPES = new Map();
const ALIASES = new Map();

export const DEFAULT_DOC_TYPE = 'slides';

const REQUIRED = ['name', 'directives', 'start', 'directive', 'finish', 'write'];

export function registerDocType(def) {
    for (const key of REQUIRED) {
        if (def[key] === undefined) throw new Error(`Document type '${def.name || '?'}' is missing ${key}`);
    }
    if (TYPES.has(def.name)) throw new Error(`Document type '${def.name}' is registered twice`);
    TYPES.set(def.name, def);
    [def.name, ...(def.aliases || [])].forEach(a => ALIASES.set(a, def.name));
}

/** The type of that name (or alias), else null. */
export function getDocType(name) {
    const canonical = ALIASES.get(String(name || DEFAULT_DOC_TYPE));
    return canonical ? TYPES.get(canonical) : null;
}

/** What type `name` can do (its `can`; unknown: nothing). */
export function docCan(name, what) {
    const t = getDocType(name);
    return Boolean(t && t.can && t.can[what]);
}

/** Where page `i` of a document of type `name` is, for messages: "slide 3 (Results)", "the page". */
export function placeName(name, i, title = '') {
    const t = getDocType(name) || {};
    const noun = t.noun || 'page';
    return t.onePage ? `the ${noun}` : `${noun} ${i + 1}${title ? ` (${title})` : ''}`;
}

export function docTypes() {
    return [...TYPES.values()];
}

/** Every directive word some type adds (for the parser and the code editor's colours). */
export function docTypeDirectives() {
    return [...new Set(docTypes().flatMap(t => t.directives))];
}

/** The directive words that hold elements, in any type (.slide, .master, .page). */
export function docTypeContainers() {
    return [...new Set(docTypes().flatMap(t => t.containers || []))];
}

/** Those followed by an indented text (a slide's .notes). */
export function docTypeBodyDirectives() {
    return [...new Set(docTypes().flatMap(t => t.bodyDirectives || []))];
}

/** The owner of a directive's indented lines when they are a plain text (notes). */
export const BODY_TEXT = '__body_text__';
export function bodyText(set) {
    return { type: BODY_TEXT, set };
}
