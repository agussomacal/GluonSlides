// ============================================================
// code-editor/params.js — Suggestions for a line of key:value
// parameters (a directive's, an override's), for providers: the keys not
// yet on the line, or the values of the key being typed. Text only.
// ============================================================

/** The keys already written on a line (key:… pairs). */
export function lineKeys(lineText) {
    return new Set([...String(lineText).matchAll(/(?:^|\s)([A-Za-z]\w*):/g)].map(m => m[1]));
}

/** Does candidate (a string or { text }) continue what was typed (and is more than it)? */
export function continues(candidate, typed) {
    const t = String(typed).toLowerCase();
    const c = String(candidate.text ?? candidate).toLowerCase();
    return c.startsWith(t) && c !== t;
}

/**
 * At the cursor of a parameter line: the values of key:… being typed,
 * or the keys `params` not yet on the line. Always answers (an empty
 * list when there is nothing to offer): the line is the caller's.
 *   valuesOf(key)  the values a key takes ([] if free)
 */
export function paramCompletions(ctx, { params = [], valuesOf = () => [] } = {}) {
    const { before, indent } = ctx;
    const word = before.match(/[^\s]*$/)[0];
    if (/^[A-Za-z]\w*:/.test(word)) {
        const key = word.slice(0, word.indexOf(':'));
        const typed = word.slice(key.length + 1);
        const list = (valuesOf(key) || [])
            .filter(v => continues(v, typed) || typed === '').filter(v => v !== typed)
            .map(v => ({ text: `${key}:${v} `, displayText: v }));
        return ctx.result(list, ctx.ch - word.length);
    }
    if (/^[A-Za-z]*$/.test(word) && before.length > indent.length && /\s$/.test(before.slice(0, before.length - word.length))) {
        const present = lineKeys(ctx.lineText.trim());
        const list = params
            .filter((k, i, all) => all.indexOf(k) === i && !present.has(k))
            .filter(k => k.toLowerCase().startsWith(word.toLowerCase()))
            .map(k => ({ text: `${k}:`, displayText: k, chainValues: (valuesOf(k) || []).length > 0 }));
        return ctx.result(list, ctx.ch - word.length);
    }
    return ctx.result([], ctx.ch);
}

/** The first non-indented line at or above `line` (the directive whose body a line is in). */
export function enclosingDirective(ctx, line = ctx.line) {
    for (let i = line; i >= 0; i--) {
        const t = ctx.getLine(i);
        if (/^\S/.test(t)) return t;
    }
    return '';
}
