// ============================================================
// core/fields.js — Automatic fields in text: commands replaced by
// their value on each slide (when drawing, presenting and exporting;
// the .gl text keeps the command).
//
//   \slidenumber  \totalslides       7 / 24 (as presented: continuation
//                                    pages of long reference lists
//                                    count; build steps don't)
//   \slidetitle  \sectiontitle       the slide's name, its section
//   \presentationtitle \author \date from the .project header
//   \tableofcontents                 the sections, the current one bold
//
// Which slide a text belongs to: renderers that draw other slides than
// the current one (thumbnails, exports) wrap the drawing in
// withSlideContext(); otherwise it is the slide being edited.
// ============================================================

import { slideTitle, sectionTitle } from './versionTexts.js';
import { state } from './state.js';
import { expandSlides } from './bibPages.js';
import { TEXT_COMMANDS } from './textCommands.js';

export const FIELDS = [
    { name: 'slidenumber', label: 'Slide number', example: '7' },
    { name: 'totalslides', label: 'Number of slides', example: '24' },
    { name: 'slidetitle', label: 'Slide title' },
    { name: 'sectiontitle', label: 'Section title' },
    { name: 'presentationtitle', label: 'Presentation title' },
    { name: 'author', label: 'Author (Project settings)' },
    { name: 'date', label: 'Date (Project settings)' },
    { name: 'tableofcontents', label: 'Table of contents (sections)' },
];

const FIELD_RE = new RegExp(String.raw`\\(${FIELDS.map(f => f.name).join('|')})(?![A-Za-z])(\s*\{\})?`, 'g');

let context = null;      // { source, number, total } of the slide being drawn
let numbering_busy = false;
// the numbering is cached on the project: p._numbering = { first: Map(source -> number), total }

/** Draws `fn` as slide `source` (index in state.slides), presented as `number`. */
export function withSlideContext(ctx, fn) {
    const previous = context;
    context = ctx;
    try {
        return fn();
    } finally {
        context = previous;
    }
}

/** Forget the cached numbering (slides, bibliography or sizes changed). */
export function invalidateNumbering(p = state) {
    delete p._numbering;
}

/** First presented number of every slide, and the presented total. */
function presentedNumbering(p = state) {
    if (p._numbering) return p._numbering;
    if (numbering_busy) {
        // Measuring a reference list while numbering: plain numbers.
        return { first: new Map((p.slides || []).map((_, i) => [i, i + 1])), total: (p.slides || []).length };
    }
    numbering_busy = true;
    try {
        const first = new Map();
        const pages = expandSlides(p);
        pages.forEach((page, i) => { if (!first.has(page.source)) first.set(page.source, i + 1); });
        Object.defineProperty(p, '_numbering', { value: { first, total: pages.length }, configurable: true, enumerable: false, writable: true });
    } finally {
        numbering_busy = false;
    }
    return p._numbering;
}

/** Context for project slide `source` (its first presented page). */
export function contextForSlide(source, p = state) {
    const n = presentedNumbering(p);
    return { source, number: n.first.get(source) || source + 1, total: n.total };
}

/** The slide being edited in the open project (the editor's session says: editor-core/session.js). */
let editedSlide = () => 0;
export function setEditedSlide(fn) {
    editedSlide = fn;
}

function currentContext(p = state) {
    if (context) return context;
    // Editing a master: show the values of the current slide.
    return contextForSlide(Math.max(0, (p === state ? editedSlide() : 0) || 0), p);
}

/** The slide being drawn (its index in p.slides): what is behind an object (core/backdrop.js). */
export function currentSlideSource(p = state) {
    if (context) return context.source;
    return Math.max(0, (p === state ? editedSlide() : 0) || 0);
}

/** Markdown-safe text (field values are plain text: a $ is a dollar, not math). */
function plain(s) {
    return String(s ?? '').replace(/([\\`*_[\]<>#|$])/g, '\\$1');
}

export function sectionOf(index, p = state) {
    const slide = (p.slides || [])[index];
    return (slide && slide.section) || '';
}

/** Section names in order (each once). */
export function sectionNames(p = state) {
    const out = [];
    (p.slides || []).forEach(s => {
        if (s.section && out[out.length - 1] !== s.section && !out.includes(s.section)) out.push(s.section);
    });
    return out;
}

export function formatDate(value) {
    const v = String(value ?? '').trim();
    if (!v) return '';
    const d = v.toLowerCase() === 'today' ? new Date() : (/^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00`) : null);
    if (!d || Number.isNaN(d.getTime())) return v; // free text, e.g. "Spring 2026"
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function tableOfContents(currentSection, p = state) {
    const names = sectionNames(p);
    if (!names.length) return '_No sections yet: give slides a section (Properties, with no object selected)._';
    // each in the version shown (core/versionTexts.js): the name of its first slide's section
    const shown = (n) => sectionTitle((p.slides || []).findIndex(s => s.section === n), p) || n;
    return names.map((n, i) => (n === currentSection ? `${i + 1}. **${plain(shown(n))}**` : `${i + 1}. ${plain(shown(n))}`)).join('\n');
}

/** Replaces the field commands in `text` with this slide's values. */
export function resolveFields(text, p = state) {
    const raw = String(text ?? '');
    if (!raw.includes('\\')) return raw;
    FIELD_RE.lastIndex = 0;
    if (!FIELD_RE.test(raw)) return raw;
    FIELD_RE.lastIndex = 0;
    const ctx = currentContext(p);
    const slide = (p.slides || [])[ctx.source];
    return raw.replace(FIELD_RE, (_, name) => {
        switch (name) {
            case 'slidenumber': return String(ctx.number);
            case 'totalslides': return String(ctx.total);
            case 'slidetitle': return plain(slide ? slideTitle(slide, p) : ''); // in the version shown (core/versionTexts.js)
            case 'sectiontitle': return plain(sectionTitle(ctx.source, p));
            case 'presentationtitle': return plain(p.projectName || '');
            case 'author': return plain(p.author || '');
            case 'date': return plain(formatDate(p.date));
            case 'tableofcontents': return tableOfContents(sectionOf(ctx.source, p), p);
            default: return _;
        }
    });
}

// ---------- Suggestions after "\" (canvas text boxes and the inspector) ----------

/** Commands offered after a backslash: the fields, then bibliography commands. */
const CITE_COMMANDS = [
    { name: 'cite', label: 'Citation [1] / (Smith, 2020)', insert: 'cite{' },
    { name: 'citet', label: 'Citation as text: Smith (2020)', insert: 'citet{' },
    { name: 'fullcite', label: 'Full reference', insert: 'fullcite{' },
    { name: 'printbibliography', label: 'List of references' },
    { name: 'var', label: 'A variable\'s value (Project settings → Variables, sliders)', insert: 'var{' },
];

/** Text just before the cursor ending in a command being typed: group 1 = its letters. */
export const OPEN_COMMAND_RE = /(?:^|[^\\A-Za-z])\\([A-Za-z]*)$/;

/** [{ name, label, insert }] whose name starts with `typed`. */
export function commandCandidates(typed = '') {
    const t = typed.toLowerCase();
    return [...FIELDS.map(f => ({ name: f.name, label: f.label, insert: f.name })), ...CITE_COMMANDS.map(c => ({ insert: c.name, ...c })), ...TEXT_COMMANDS]
        .filter(c => c.name.startsWith(t) && c.name !== t);
}
