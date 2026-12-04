// ============================================================
// editor/inspector/providers/layouts.js — Slide layouts (core/
// layouts.js) in the source: the layouts known for layout:… on a slide
// or master line, and Ctrl+click on a layout name: its definition.
// A provider of the code editor.
// ============================================================

import { allLayouts } from '../../../core/layouts.js';
import { definitionRefAt } from '../glNavigation.js';

export const layoutsProvider = {
    name: 'layouts',
    complete(ctx) {
        if (!/^\s*\.(slide|master)\b/.test(ctx.lineText)) return undefined;
        const word = ctx.before.match(/[^\s]*$/)[0];
        const m = word.match(/^layout:(.*)$/);
        if (!m) return undefined;
        const typed = m[1];
        const list = allLayouts()
            .filter(l => l.name.toLowerCase().startsWith(typed.toLowerCase()) && l.name !== typed)
            .map(l => ({ text: `layout:${l.name} `, displayText: `${l.name}${l.label && l.label !== l.name ? `  —  ${l.label}` : ''}` }));
        return ctx.result(list, ctx.ch - word.length);
    },
    definition(ctx) {
        const ref = definitionRefAt(ctx.lineText, ctx.ch);
        return ref && ref.kind === 'layout' ? ref : null;
    },
};
