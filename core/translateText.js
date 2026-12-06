// ============================================================
// core/translateText.js — A text made ready for a translation model
// (backend/translator.py) and put back together after: what must not be
// translated is swapped for numbered marks the model leaves as they are
// ({0}, {1}…), then put back.
//
//   prepareText(text)   { segments, rebuild(translated) }: segments the
//                       model translates (a line's words, its marks in it);
//                       rebuild(list) the text again, or null where a
//                       translation lost or doubled a mark
//   splitAtMarks(segment)  [{ text, mark }]: a segment in pieces (to
//                       translate between the marks one by one, when the
//                       model lost one)
//
// Kept as written: math ($…$, $$…$$, \(…\), \[…\]), code (`…`), commands
// (\var{…}, \cite{…}, \ref{…}: the whole command), the command of those
// holding words (\textbf{, \emph{, \textcolor{c}{… and their closing
// brace: the words inside are translated), Markdown's marks (a line's
// #, - or 1. in front, ** and *, a link's [ and ](target)), HTML tags,
// addresses. A line is a segment (blank lines and line breaks kept);
// a line with nothing to translate is kept as it is. No DOM.
// ============================================================

/** Commands whose last braced argument is words (translated): their name -> how many arguments before it. */
const WORD_COMMANDS = {
    textbf: 0, textit: 0, emph: 0, underline: 0, textsc: 0, textsf: 0, textrm: 0, textup: 0, textsl: 0,
    textcolor: 1, highlight: 1, colorbox: 1, fbox: 0, mbox: 0, text: 0,
};

const MARK_RE = /\{(\d+)\}/g;

/** The end of a balanced {…} starting at s[i] ('{'), or -1. */
function braceEnd(s, i) {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
        if (s[j] === '\\') { j++; continue; }
        if (s[j] === '{') depth++;
        else if (s[j] === '}' && --depth === 0) return j;
    }
    return -1;
}

/** A line cut into words and kept pieces: [{ keep: true|false, text }]. */
function cutLine(line) {
    const parts = [];
    const keep = (text) => { if (text) parts.push({ keep: true, text }); };
    const words = (text) => { if (text) parts.push({ keep: false, text }); };
    const open = []; // word commands' braces open
    let buf = '';
    const flush = () => { words(buf); buf = ''; };
    let i = 0;
    const s = line;
    const at = (re) => { re.lastIndex = i; const m = re.exec(s); return m && m.index === i ? m[0] : null; };
    while (i < s.length) {
        const ch = s[i];
        let m;
        // math
        if ((m = at(/\$\$[\s\S]*?\$\$/y)) || (m = at(/\$(?:[^$\\\n]|\\.)+\$/y)) || (m = at(/\\\([\s\S]*?\\\)/y)) || (m = at(/\\\[[\s\S]*?\\\]/y))) {
            flush(); keep(m); i += m.length; continue;
        }
        // code, HTML tags, addresses, a link's target
        if ((m = at(/`[^`\n]*`/y)) || (m = at(/<\/?[A-Za-z][^>\n]*>/y)) || (m = at(/https?:\/\/[^\s)\]]+/y)) || (m = at(/\]\([^)\s]*\)/y))) {
            flush(); keep(m); i += m.length; continue;
        }
        if (ch === '\\') {
            const name = at(/\\[A-Za-z]+\*?/y);
            if (!name) { flush(); keep(s.slice(i, i + 2)); i += 2; continue; }
            const bare = name.slice(1).replace(/\*$/, '');
            let j = i + name.length;
            if (bare in WORD_COMMANDS) {
                // the command and the arguments before its words kept, its words translated
                let ok = true;
                for (let a = 0; a < WORD_COMMANDS[bare]; a++) {
                    if (s[j] !== '{') { ok = false; break; }
                    const e = braceEnd(s, j);
                    if (e < 0) { ok = false; break; }
                    j = e + 1;
                }
                if (ok && s[j] === '{') {
                    flush(); keep(s.slice(i, j + 1)); open.push(true); i = j + 1; continue;
                }
            }
            // any other command: kept whole, with its [options] and {arguments}
            const opt = /\[[^\]\n]*\]/y;
            for (;;) {
                if (s[j] === '[') { opt.lastIndex = j; const o = opt.exec(s); if (o) { j += o[0].length; continue; } }
                if (s[j] === '{') { const e = braceEnd(s, j); if (e >= 0) { j = e + 1; continue; } }
                break;
            }
            flush(); keep(s.slice(i, j)); i = j; continue;
        }
        if (ch === '}' && open.length) { open.pop(); flush(); keep('}'); i++; continue; }
        if (ch === '{' || ch === '}') { flush(); keep(ch); i++; continue; }
        // Markdown: bold / italic marks, a link's [
        if ((m = at(/\*\*|__|~~|\*/y)) || (ch === '[' && s.indexOf('](', i) > i ? (m = '[') : null)) {
            flush(); keep(m); i += m.length; continue;
        }
        buf += ch;
        i++;
    }
    flush();
    return parts;
}

/** A line's front: indentation, a heading's #, a list's - or 1., a quote's >. */
const FRONT_RE = /^(\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s*)*)/;

/**
 * A text ready for the model: { segments, rebuild }. Each line with words
 * is a segment (its kept pieces as marks: "Le {0} converge"); rebuild
 * takes their translations (same order) and gives the text, or null for
 * the segments where a mark went missing or came twice (see splitAtMarks).
 */
export function prepareText(text) {
    const lines = String(text ?? '').split('\n');
    const segments = [];
    const plan = lines.map(line => {
        const front = (line.match(FRONT_RE) || [''])[0];
        const rest = line.slice(front.length);
        const trail = (rest.match(/\s*$/) || [''])[0];
        const body = rest.slice(0, rest.length - trail.length);
        const parts = cutLine(body);
        // kept pieces next to each other as one mark
        const merged = [];
        parts.forEach(pt => {
            const last = merged[merged.length - 1];
            if (last && last.keep && pt.keep) last.text += pt.text;
            else if (pt.keep || pt.text.trim() || !last || !last.keep) merged.push({ ...pt });
            else last.text += pt.text; // spaces between kept pieces: kept with them
        });
        if (!merged.some(pt => !pt.keep && /[\p{L}]/u.test(pt.text))) return { line };
        const kept = [];
        let seg = '';
        merged.forEach((pt, k) => {
            if (!pt.keep) { seg += pt.text; return; }
            const prev = merged[k - 1];
            const next = merged[k + 1];
            kept.push({
                text: pt.text,
                // glued to the words before / after (** bold **: no space there in the translation either)
                gluedBefore: Boolean(prev && !/\s$/.test(prev.text)),
                gluedAfter: Boolean(next && !/^\s/.test(next.text)),
            });
            seg += `{${kept.length - 1}}`;
        });
        // the segment without its outer spaces (kept around it)
        const lead = (seg.match(/^\s*/) || [''])[0];
        const tail = (seg.match(/\s*$/) || [''])[0];
        segments.push(seg.trim());
        return { front, trail, lead, tail, kept, index: segments.length - 1 };
    });
    const rebuild = (translated) => {
        const failed = [];
        const out = plan.map(pl => {
            if (pl.line !== undefined) return pl.line;
            const t = restore(String((translated || [])[pl.index] ?? ''), pl.kept);
            if (t === null) { failed.push(pl.index); return null; }
            return pl.front + pl.lead + t + pl.tail + pl.trail;
        });
        return failed.length ? { text: null, failed } : { text: out.join('\n'), failed };
    };
    return { segments, rebuild };
}

/** The kept pieces back in a translation, or null when a mark is missing or there twice. */
function restore(t, kept) {
    const seen = kept.map(() => 0);
    let bad = false;
    t.replace(MARK_RE, (all, n) => { if (Number(n) < kept.length) seen[Number(n)]++; else bad = true; return all; });
    if (bad || seen.some(c => c !== 1)) return null;
    let out = t.replace(/[ \t]{2,}/g, ' ');
    kept.forEach((k, n) => {
        const mark = `{${n}}`;
        let re = mark.replace(/[{}]/g, '\\$&');
        if (k.gluedBefore) re = `\\s*${re}`;
        if (k.gluedAfter) re = `${re}\\s*`;
        out = out.replace(new RegExp(re), () => `\u0000${n}\u0000`);
    });
    return out.replace(/\u0000(\d+)\u0000/g, (all, n) => kept[Number(n)].text);
}

/** A segment in pieces: [{ text }] to translate and [{ mark }] (its number) kept, in order. */
export function splitAtMarks(segment) {
    const out = [];
    let last = 0;
    String(segment).replace(MARK_RE, (all, n, at) => {
        if (at > last) out.push({ text: segment.slice(last, at) });
        out.push({ mark: Number(n) });
        last = at + all.length;
        return all;
    });
    if (last < segment.length) out.push({ text: segment.slice(last) });
    return out;
}

/**
 * Translates texts with `translate(list) -> Promise<list>` (the model's,
 * one string per string): their kept pieces kept; a segment whose marks
 * the model lost translated again piece by piece between them. The texts
 * translated, in order.
 */
export async function translateTexts(texts, translate) {
    const prepared = texts.map(t => prepareText(t));
    const all = prepared.flatMap(pr => pr.segments);
    const done = all.length ? await translate(all) : [];
    let at = 0;
    const bySegment = prepared.map(pr => { const list = done.slice(at, at + pr.segments.length); at += pr.segments.length; return list; });
    // segments the model lost a mark in: the words between the marks one by one
    const again = [];
    prepared.forEach((pr, i) => {
        const r = pr.rebuild(bySegment[i]);
        if (r.text === null) r.failed.forEach(s => again.push({ i, s, pieces: splitAtMarks(pr.segments[s]) }));
    });
    const pieces = again.flatMap(a => a.pieces.filter(x => x.text !== undefined && /[\p{L}]/u.test(x.text)).map(x => x.text.trim()));
    const redone = pieces.length ? await translate(pieces) : [];
    let k = 0;
    again.forEach(a => {
        bySegment[a.i][a.s] = a.pieces.map(x => {
            if (x.mark !== undefined) return `{${x.mark}}`;
            if (!/[\p{L}]/u.test(x.text)) return x.text;
            const lead = (x.text.match(/^\s*/) || [''])[0];
            const tail = (x.text.match(/\s*$/) || [''])[0];
            return lead + String(redone[k++] ?? x.text.trim()) + tail;
        }).join('');
    });
    return prepared.map((pr, i) => {
        const r = pr.rebuild(bySegment[i]);
        return r.text === null ? null : r.text;
    });
}
