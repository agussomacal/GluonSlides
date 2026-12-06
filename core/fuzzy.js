// ============================================================
// core/fuzzy.js — Ranking what a few typed letters are closest to
// (the Ctrl+K box, ui/palette.js). No state, no DOM.
//
//   score(query, item)    how well `item` ({ title, keywords }) matches: 0 = not at all
//   rank(query, items)    the items that match, best first (ties: `boost`, then as given)
//
// Closest first: the title itself, a title starting with the query, a
// word of the title starting with it, the title containing it; then
// the same for the keywords (what else it is called: "grid" for a
// table); last, the query's letters in order in the title ("colm":
// Columns). Several words must each match somewhere. Case and accents
// don't count.
// ============================================================

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** How well one word matches one text: 0 none … 100 the text itself. */
function wordScore(word, text, base) {
    if (!text) return 0;
    if (text === word) return base;
    if (text.startsWith(word)) return base - 15;
    if (text.split(/[^a-z0-9]+/).some(w => w.startsWith(word))) return base - 25;
    if (text.includes(word)) return base - 40;
    return 0;
}

/** The query's letters in order in `text`, the closer together the better (0: not there). */
function inOrder(word, text) {
    if (word.length < 2) return 0;
    let at = -1;
    let first = -1;
    for (const ch of word) {
        at = text.indexOf(ch, at + 1);
        if (at < 0) return 0;
        if (first < 0) first = at;
    }
    const spread = at - first + 1 - word.length; // letters skipped in between
    return Math.max(1, 25 - spread * 2 - first);
}

/** How well `item` matches `query` (0: it doesn't). */
export function score(query, item) {
    const words = fold(query).split(/\s+/).filter(Boolean);
    if (!words.length) return 1;
    const title = fold(item.title);
    const keys = (item.keywords || []).map(fold);
    let total = 0;
    for (const w of words) {
        const best = Math.max(
            wordScore(w, title, 100),
            ...keys.map(k => wordScore(w, k, 70)),
            inOrder(w, title),
        );
        if (!best) return 0;
        total += best;
    }
    return total / words.length;
}

/** The items that match `query`, best first; with no query, all of them by `boost`. */
export function rank(query, items) {
    return items
        .map((item, i) => ({ item, i, s: score(query, item) }))
        .filter(x => x.s > 0)
        .sort((a, b) => (b.s + (b.item.boost || 0)) - (a.s + (a.item.boost || 0)) || a.i - b.i)
        .map(x => x.item);
}
