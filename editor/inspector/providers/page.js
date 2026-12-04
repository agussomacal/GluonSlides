// ============================================================
// editor/inspector/providers/page.js — The page document type's lines
// (types/page/lang.js): .page {Title} id:1. A provider of the code
// editor, offered in a page document only (.project … type:page).
// ============================================================

import { paramCompletions } from '../../../code-editor/params.js';
import { valuesFor } from './format.js';

export const pageProvider = {
    name: 'page',
    directives: (ctx) => (ctx && ctx.docType() === 'page' ? [{ text: '.page {', displayText: '.page {Title} id:  (the page: one per file)' }] : []),
    complete(ctx) {
        if (!ctx.lineText.trim().startsWith('.page')) return undefined;
        return paramCompletions(ctx, { params: ['id'], valuesOf: (k) => valuesFor(ctx, k) });
    },
};
