// ============================================================
// types/page/editor/source.js — The page type's lines in the source
// view (types/page/lang.js): .page {Title} id:1. Its editor's `source`
// part (editor/docEditor.js), asked by the code editor in a page.
// ============================================================

import { paramCompletions } from '../../../code-editor/params.js';
import { valuesFor } from '../../../editor/inspector/providers/format.js';

export const source = {
    directives: () => [{ text: '.page {', displayText: '.page {Title} id:  (the page: one per file)' }],
    complete(ctx) {
        if (!ctx.lineText.trim().startsWith('.page')) return undefined;
        return paramCompletions(ctx, { params: ['id'], valuesOf: (k) => valuesFor(ctx, k) });
    },
};
