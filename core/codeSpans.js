// ============================================================
// core/codeSpans.js — Markdown code (`inline` and ```fenced```) is
// shown as written: fields, variables, citations, \printbibliography
// and text commands are not replaced inside it, nor counted as cited.
//
//   const { text, restore } = protectCode(raw);   // code → GLCODE0X …
//   … resolve commands in text …
//   restore(result)                               // code back, as written
// ============================================================

const CODE_RE = /```[\s\S]*?```|``(?!`)[\s\S]*?``|`[^`\n]+`/g;
const TOKEN_RE = /GLCODE(\d+)X/g;

/** The text with its code spans replaced by tokens, and a function putting them back. */
export function protectCode(raw) {
    const pieces = [];
    const text = String(raw ?? '').replace(CODE_RE, (m) => {
        pieces.push(m);
        return `GLCODE${pieces.length - 1}X`;
    });
    const restore = (s) => (pieces.length ? String(s).replace(TOKEN_RE, (t, i) => (pieces[Number(i)] !== undefined ? pieces[Number(i)] : t)) : s);
    return { text, restore };
}

/** The text without its code spans (to look for commands in it). */
export function withoutCode(raw) {
    return String(raw ?? '').replace(CODE_RE, ' ');
}
