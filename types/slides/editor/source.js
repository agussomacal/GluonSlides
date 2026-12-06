// ============================================================
// types/slides/editor/source.js — The slides type's lines in the
// source view (types/slides/lang.js): .slide, .section, .master,
// .notes and their parameters. Its editor's `source` part
// (editor/docEditor.js), asked by the code editor in a slides file.
// ============================================================

import { paramCompletions } from '../../../code-editor/params.js';
import { valuesFor } from '../../../editor/inspector/providers/format.js';

export const source = {
    directives: () => [
        { text: '.slide {', displayText: '.slide {Title} id:' },
        { text: '.section {', displayText: '.section {Name}  (the following slides)' },
        { text: '.master {', displayText: '.master {Name} id:  (drawn under every slide)' },
        { text: '.notes', displayText: '.notes  (speaker notes, indented below)' },
    ],
    complete(ctx) {
        const text = ctx.lineText.trim();
        const params = text.startsWith('.slide') ? ['id', 'master'] : text.startsWith('.master') ? ['id'] : null;
        if (!params) return undefined;
        return paramCompletions(ctx, { params, valuesOf: (k) => valuesFor(ctx, k) });
    },
};
