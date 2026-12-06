// ============================================================
// export/versions.js — Versions in an exported file (core/gl/versions.js):
// the file holds every value the export includes (all, unless the
// export dialog unticked some); an object that differs between them is
// written once per variant, each tagged with the combinations it is for
// (data-glv="lang=fr&audience=expert lang=fr&audience=general"); the
// others once. The reader chooses at the top right (a menu per version
// with more than one value): a value in the address (?lang=fr) first,
// then the last one chosen (kept by the browser), the browser's language
// for a version named lang, else the default.
//
//   exportedValues(p, asked)   { name: [values] } the export includes
//   combos(values)             every combination: [{ name: value }]
//   comboKey(combo)            'lang=fr&audience=expert'
//   withEachCombo(p, list, fn) fn(combo) with the project shown in it
//   mergeVariants(lists, list) per-object markup of each combination, as one
//   versionsMenu(p, values)    the menu's markup and script (none for one combination)
// ============================================================

import { declaredVersions, chosen, combos, comboKey, withChoice } from '../core/gl/versions.js';

export { combos, comboKey };
import { languageName } from '../core/languages.js';
import { escapeHtml } from '../core/render.js';

/**
 * The values an export includes, per version: `asked` { name: [values] }
 * (the export dialog), 'shown' (the editor's: PDF, presenting), or all.
 * A version left with none: its default.
 */
export function exportedValues(p, asked = null) {
    const out = {};
    declaredVersions(p).forEach(v => {
        let vals;
        if (asked === 'shown') vals = [chosen(p)[v.name]];
        else if (asked && Array.isArray(asked[v.name])) vals = v.values.filter(x => asked[v.name].includes(x));
        else vals = [...v.values];
        out[v.name] = vals.length ? vals : [v.values[0]];
    });
    return out;
}

/** fn(combo) for each combination, the project shown in it (its choice put back after): the results. */
export function withEachCombo(p, list, fn) {
    return list.map(c => withChoice(p, c, () => fn(c)));
}

/**
 * Markup lists (one per combination, an entry per object, same order)
 * as one: an object the same in all of them once; otherwise each variant
 * tagged with the combinations showing it (none: hidden there).
 */
export function mergeVariants(lists, list) {
    if (lists.length <= 1) return lists[0] || [];
    const n = Math.max(...lists.map(l => l.length));
    const out = [];
    for (let i = 0; i < n; i++) {
        const groups = new Map();
        lists.forEach((l, ci) => {
            const html = l[i] || '';
            if (!groups.has(html)) groups.set(html, []);
            groups.get(html).push(comboKey(list[ci]));
        });
        if (groups.size === 1) { out.push([...groups.keys()][0]); continue; }
        groups.forEach((keys, html) => {
            if (html) out.push(html.replace(/^<div /, `<div data-glv="${escapeHtml(keys.join(' '))}" `));
        });
    }
    return out;
}

/** Labels with translations (a site's menu: data-gl-tr='{"fr":…}') shown in language `lang` (else as written). */
const TRANSLATE_LABELS = `function (lang) {
    [].forEach.call(document.querySelectorAll('[data-gl-tr]'), function (n) {
        if (!n.hasAttribute('data-gl-tr0')) n.setAttribute('data-gl-tr0', n.textContent);
        var t = {}; try { t = JSON.parse(n.getAttribute('data-gl-tr')); } catch (e) { /* as written */ }
        n.textContent = (lang && t[lang]) || n.getAttribute('data-gl-tr0');
    });
}`;

/** CSS for the variants and the menu. */
export const VERSIONS_CSS = `
[data-glv]:not(.gl-von) { display: none !important; }
.gl-versions { position: fixed; top: 10px; right: 12px; z-index: 2100; display: flex; gap: 6px; font: 13px system-ui, sans-serif; opacity: 0.55; transition: opacity 0.2s; }
.gl-versions:hover, .gl-versions:focus-within { opacity: 1; }
.gl-versions select { font: inherit; padding: 4px 8px; border-radius: 6px; border: 1px solid rgba(127, 127, 127, 0.4); background: rgba(15, 23, 42, 0.8); color: #f8fafc; cursor: pointer; }
body.gluon-page .gl-versions { opacity: 1; }
body.gluon-page .gl-versions select { background: rgba(255, 255, 255, 0.92); color: #0f172a; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15); }
body.gl-has-versions .gl-site-nav { padding-right: 180px; }
body.gluon-presenter .gl-versions { display: none; }
@media print { .gl-versions { display: none !important; } }
`;

/** A value as the reader sees it: a language in its own name. */
const shown = (name, value) => (name === 'lang' ? languageName(value) : value);

/**
 * The menu (markup) and the script choosing the version shown: {
 * markup, script, lang } (empty when the export holds one combination;
 * lang: the language first shown, for <html lang>). The script sets
 * window.GLUON_VERSION, <html data-glversion> (the combination's key)
 * and sends gluon-version on a change; window.GluonVersions { info,
 * get(), set(choice, from) } lets the viewer change it (presenting: the
 * presenter's menu, L, the other window's choice).
 *   start       the choice to start in, before the reader's last and the
 *               browser's (presenting: the editor's)
 *   presenting  no menu at the top right (the presenter view has its own; L)
 */
export function versionsMenu(p, values, { start = null, presenting = false } = {}) {
    const versions = declaredVersions(p).filter(v => values[v.name]);
    const first = Object.fromEntries(versions.map(v => [v.name, values[v.name][0]]));
    const lang = first.lang || '';
    if (combos(values).length <= 1) {
        // one combination: fixed, no menu (its key still set, for the CSS scoped by it)
        const fixed = `<script>document.documentElement.setAttribute('data-glversion', ${JSON.stringify(comboKey(first))});window.GLUON_VERSION = ${JSON.stringify(first)};(${TRANSLATE_LABELS})(${JSON.stringify(first.lang || '')});<\/script>`;
        return { markup: '', script: versions.length ? fixed : '', lang };
    }
    const info = versions.map(v => ({ name: v.name, label: v.label || v.name, values: values[v.name] }));
    const markup = presenting ? '' : `<div class="gl-versions">${info.filter(v => v.values.length > 1).map(v => `<select data-glversion-pick="${escapeHtml(v.name)}" aria-label="${escapeHtml(v.label)}" title="${escapeHtml(v.label)}">${v.values.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(shown(v.name, x))}</option>`).join('')}</select>`).join('')}</div>`;
    const script = `<script>(function () {
var V = ${JSON.stringify(info).replace(/</g, '\\u003c')};
var START = ${JSON.stringify(start || {}).replace(/</g, '\\u003c')};
var html = document.documentElement;
document.body.classList.add('gl-has-versions');
var search = location.search;
try { if (!search && window.parent !== window) search = window.parent.location.search; } catch (e) { /* another origin */ }
var asked = new URLSearchParams(search || '');
// the choice made on another page of the same file (export/bundle.js: pages in frames of one page), then the browser's memory
function shared() { try { return window.parent !== window ? window.parent.__gluonVersion || null : null; } catch (e) { return null; } }
function kept(name) { var sh = shared(); if (sh && sh[name]) return sh[name]; try { return localStorage.getItem('gluon-version:' + name); } catch (e) { return null; } }
function keep(name, value) {
    try { if (window.parent !== window) { var sh = window.parent.__gluonVersion || (window.parent.__gluonVersion = {}); sh[name] = value; } } catch (e) { /* another origin */ }
    try { localStorage.setItem('gluon-version:' + name, value); } catch (e) { /* not kept */ }
}
var cur = {};
V.forEach(function (v) {
    var has = function (x) { return v.values.indexOf(x) >= 0; };
    var pick = asked.get(v.name);
    if (!has(pick)) pick = (shared() || {})[v.name]; // chosen on another page of this file
    if (!has(pick)) pick = START[v.name];
    if (!has(pick)) pick = kept(v.name);
    if (!has(pick) && v.name === 'lang') {
        (navigator.languages || [navigator.language]).some(function (l) {
            l = String(l || '').toLowerCase();
            var hit = v.values.filter(function (x) { return x.toLowerCase() === l; })[0]
                || v.values.filter(function (x) { return x.toLowerCase().split('-')[0] === l.split('-')[0]; })[0];
            if (hit) pick = hit;
            return Boolean(hit);
        });
    }
    cur[v.name] = has(pick) ? pick : v.values[0];
});
function key() { return V.map(function (v) { return v.name + '=' + cur[v.name]; }).join('&'); }
function apply(from) {
    var k = key();
    html.setAttribute('data-glversion', k);
    if (cur.lang) html.setAttribute('lang', cur.lang);
    [].forEach.call(document.querySelectorAll('[data-glv]'), function (n) {
        n.classList.toggle('gl-von', n.getAttribute('data-glv').split(' ').indexOf(k) >= 0);
    });
    [].forEach.call(document.querySelectorAll('[data-glversion-pick]'), function (s) { s.value = cur[s.getAttribute('data-glversion-pick')]; });
    (${TRANSLATE_LABELS})(cur.lang || '');
    window.GLUON_VERSION = Object.assign({}, cur);
    window.dispatchEvent(new CustomEvent('gluon-version', { detail: Object.assign({ __from: from || '' }, cur) }));
}
window.GluonVersions = {
    info: V,
    get: function () { return Object.assign({}, cur); },
    key: key,
    // choice: { name: value }; from: who changed it ('' here, 'message' from the other window)
    set: function (choice, from) {
        V.forEach(function (v) { if (choice && v.values.indexOf(choice[v.name]) >= 0) cur[v.name] = choice[v.name]; });
        apply(from);
    },
};
document.addEventListener('change', function (e) {
    var s = e.target.closest && e.target.closest('[data-glversion-pick]');
    if (!s) return;
    cur[s.getAttribute('data-glversion-pick')] = s.value;
    keep(s.getAttribute('data-glversion-pick'), s.value);
    apply();
});
apply();
})();<\/script>`;
    return { markup, script, lang };
}
