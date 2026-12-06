// ============================================================
// editor/inspector/providers/doctype.js — The document type's own lines
// (.slide, .page, .entry…): the provider asks the `source` part of the
// type the file's .project line names (editor/docEditor.js editorOf;
// types/<name>/editor/source.js), a provider without a name.
// ============================================================

import { editorOf } from '../../docEditor.js';

const sourceOf = (ctx) => (ctx && editorOf(ctx.docType()).source) || {};

export const docTypeProvider = {
    name: 'doctype',
    directives: (ctx) => { const s = sourceOf(ctx); return typeof s.directives === 'function' ? s.directives(ctx) : []; },
    complete: (ctx) => { const s = sourceOf(ctx); return typeof s.complete === 'function' ? s.complete(ctx) : undefined; },
    definition: (ctx) => { const s = sourceOf(ctx); return typeof s.definition === 'function' ? s.definition(ctx) : null; },
};
