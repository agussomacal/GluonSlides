// ============================================================
// editor/inspector/providers/macros.js — Macros (core/macros.js) in the
// source: .macro.<name> lines and their parameters, ::name overrides in
// an instance (the definition's element names, then that element's
// parameters), and Ctrl+click on .macro.<name> or .import {file}: its
// definition. A provider of the code editor.
// ============================================================

import { getMacro, macroNames } from '../../../core/macros.js';
import { paramCompletions } from '../../../code-editor/params.js';
import { elementProps, valuesFor } from './format.js';
import { definitionRefAt } from '../glNavigation.js';

/** The .macro.<name> instance whose body line `line` is in, if any. */
function enclosingMacro(ctx) {
    const indentOf = (s) => s.match(/^[ \t]*/)[0].length;
    const here = indentOf(ctx.getLine(ctx.line));
    for (let i = ctx.line - 1; i >= 0; i--) {
        const line = ctx.getLine(i);
        if (line.trim() === '' || indentOf(line) >= here) continue;
        const m = line.trim().match(/^\.macro\.([\w-]+)/);
        return m ? getMacro(m[1]) : null; // the app's own too (core/builtinMacros.js)
    }
    return null;
}

function findNamed(elements, name) {
    for (const el of elements || []) {
        if (el.name === name) return el;
        const inner = findNamed(el.children, name);
        if (inner) return inner;
    }
    return null;
}

export const macrosProvider = {
    name: 'macros',
    directives: () => macroNames()
        .map(name => ({ text: `.macro.${name} `, displayText: `.macro.${name}  (macro)` })),
    complete(ctx) {
        // ::name inside a macro instance
        if (/^::[\w-]*$/.test(ctx.text)) {
            const macro = enclosingMacro(ctx);
            if (!macro) return ctx.result([], ctx.ch);
            const typed = ctx.text.slice(2);
            const list = (macro.children || [])
                .filter(c => c.name && c.name.toLowerCase().startsWith(typed.toLowerCase()) && c.name !== typed)
                .map(c => ({ text: `::${c.name} `, displayText: `::${c.name}  (${c.type})` }));
            return ctx.result(list, ctx.indent.length);
        }
        const text = ctx.lineText.trim();
        let m;
        if ((m = text.match(/^::([\w-]+)/))) {
            const macro = enclosingMacro(ctx);
            const target = macro && findNamed(macro.children, m[1]);
            const params = target ? [...elementProps(target.type), 'hidden'] : ['hidden'];
            return paramCompletions(ctx, { params, valuesOf: (k) => valuesFor(ctx, k) });
        }
        if (/^\.macro\./.test(text)) {
            return paramCompletions(ctx, { params: ['id', 'name', 'step', 'locked', ...elementProps('macro')], valuesOf: (k) => valuesFor(ctx, k) });
        }
        return undefined;
    },
    definition(ctx) {
        const ref = definitionRefAt(ctx.lineText, ctx.ch);
        return ref && (ref.kind === 'macro' || ref.kind === 'file') ? ref : null;
    },
};
