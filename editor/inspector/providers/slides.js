// ============================================================
// editor/inspector/providers/slides.js — The slides document type's
// lines (types/slides/lang.js): .slide, .section, .master, .notes and
// their parameters. A provider of the code editor: another document
// type gives its own.
// ============================================================

import { paramCompletions } from '../../../code-editor/params.js';
import { valuesFor } from './format.js';

export const slidesProvider = {
    name: 'slides',
    directives: (ctx) => (ctx && ctx.docType() !== 'slides' ? [] : [
        { text: '.slide {', displayText: '.slide {Title} id:' },
        { text: '.section {', displayText: '.section {Name}  (the following slides)' },
        { text: '.master {', displayText: '.master {Name} id:  (drawn under every slide)' },
        { text: '.notes', displayText: '.notes  (speaker notes, indented below)' },
    ]),
    complete(ctx) {
        const text = ctx.lineText.trim();
        const params = text.startsWith('.slide') ? ['id', 'master'] : text.startsWith('.master') ? ['id'] : null;
        if (!params) return undefined;
        return paramCompletions(ctx, { params, valuesOf: (k) => valuesFor(ctx, k) });
    },
};
