// ============================================================
// core/versionEdits.js — Changing a project's versions (Project
// settings → Versions): add one (a language, another kind), add,
// rename, reorder (the first is the default) and remove values; the
// blocks follow everywhere (objects, slides' and sections' names, notes,
// the project's macros and macro parts): a renamed value renamed in
// them, a removed one's blocks removed. Project p's state; no DOM.
// ============================================================

import { state, forEachElementDeep } from './state.js';
import { declaredVersions, VERSION_NAME_RE, VERSION_VALUE_RE, splitNotes, joinNotes } from './gl/versions.js';

const versionOf = (name, p) => declaredVersions(p).find(v => v.name === name) || null;

/**
 * fn(holder) for everything holding version blocks (holder.versions, which
 * fn may replace): objects (slides, masters, the project's own macros,
 * groups' children), a slide's (a page's) name, a section's name, notes,
 * a macro instance's parts (their text holds blocks: read and written
 * back). Holders left with none lose their list.
 */
function eachHolder(p, fn) {
    const visitText = (get, set) => {
        const text = get();
        if (typeof text !== 'string' || !/^\s*::[A-Za-z_]\w*:\S/m.test(text)) return;
        let parsed;
        try { parsed = splitNotes(text); } catch (e) { return; }
        const h = { versions: parsed.versions };
        fn(h);
        set(joinNotes(parsed.text, h.versions || []));
    };
    const visit = (els) => forEachElementDeep(els || [], el => {
        fn(el);
        if (el.versions && !el.versions.length) delete el.versions;
        (Array.isArray(el.overrides) ? el.overrides : []).forEach(o => visitText(() => o.body, (t) => { o.body = t; }));
    });
    (p.slides || []).forEach(s => {
        visit(s.elements);
        fn(s);
        if (s.versions && !s.versions.length) delete s.versions;
        if (s.sectionVersions) {
            const h = { versions: s.sectionVersions };
            fn(h);
            if (h.versions && h.versions.length) s.sectionVersions = h.versions; else delete s.sectionVersions;
        }
        visitText(() => s.notes, (t) => { if (t.trim()) s.notes = t; else delete s.notes; });
    });
    (p.masters || []).forEach(m => visit(m.elements));
    Object.values(p.macros || {}).forEach(m => { if (!m.source || m.source === 'project') visit(m.children); });
}

/** fn(holder, list, block) for every block, nested ones too. */
function everyBlock(p, fn) {
    const walk = (holder, list) => [...(list || [])].forEach(b => { fn(holder, list, b); walk(holder, b.versions); });
    eachHolder(p, holder => walk(holder, holder.versions));
}

/** How many objects say something for `name`:`value` (or for any value of `name`). */
export function blocksFor(name, value = null, p = state) {
    const els = new Set();
    everyBlock(p, (el, list, b) => { if (b.name === name && (value === null || b.value === value)) els.add(el); });
    return els.size;
}

/** Adds a version (name, label, values: its first the default); returns an error message or ''. */
export function addVersion(name, label, values, p = state) {
    if (!VERSION_NAME_RE.test(name || '')) return 'A name is letters, digits and _ (a variable\'s: audience, level).';
    if (versionOf(name, p)) return `The project already has “${name}”.`;
    const vals = values.map(v => String(v).trim()).filter(Boolean);
    if (!vals.length) return 'Give it at least one value (the first is the default).';
    if (vals.some(v => !VERSION_VALUE_RE.test(v))) return 'Values are letters, digits, - and _.';
    if (new Set(vals).size !== vals.length) return 'A value is there twice.';
    p.versions = [...declaredVersions(p), { name, label: label || name, values: vals }];
    return '';
}

/** Adds a value to version `name` (at the end); an error message or ''. */
export function addValue(name, value, p = state) {
    const v = versionOf(name, p);
    if (!v) return `No version “${name}”.`;
    if (!VERSION_VALUE_RE.test(value || '')) return 'Values are letters, digits, - and _.';
    if (v.values.includes(value)) return `“${value}” is already there.`;
    v.values = [...v.values, value];
    return '';
}

/** Renames a value; the objects' blocks follow. An error message or ''. */
export function renameValue(name, from, to, p = state) {
    const v = versionOf(name, p);
    if (!v || !v.values.includes(from)) return `No value “${from}”.`;
    if (from === to) return '';
    if (!VERSION_VALUE_RE.test(to || '')) return 'Values are letters, digits, - and _.';
    if (v.values.includes(to)) return `“${to}” is already there.`;
    v.values = v.values.map(x => (x === from ? to : x));
    everyBlock(p, (el, list, b) => { if (b.name === name && b.value === from) b.value = to; });
    if (p._versionChoice && p._versionChoice[name] === from) p._versionChoice[name] = to;
    return '';
}

/** Moves a value up (-1) or down (1); the first is the default. */
export function moveValue(name, value, by, p = state) {
    const v = versionOf(name, p);
    if (!v) return;
    const i = v.values.indexOf(value);
    const j = i + by;
    if (i < 0 || j < 0 || j >= v.values.length) return;
    const vals = [...v.values];
    [vals[i], vals[j]] = [vals[j], vals[i]];
    v.values = vals;
}

/** Removes a value and what the objects say for it (the last one: the version itself). */
export function removeValue(name, value, p = state) {
    const v = versionOf(name, p);
    if (!v) return;
    if (v.values.length <= 1) { removeVersion(name, p); return; }
    v.values = v.values.filter(x => x !== value);
    dropBlocks(p, b => b.name === name && b.value === value);
}

/** Removes a version and every block for it. */
export function removeVersion(name, p = state) {
    p.versions = declaredVersions(p).filter(v => v.name !== name);
    dropBlocks(p, b => b.name === name);
    if (p._versionChoice) delete p._versionChoice[name];
}

/** Sets a version's label (what the app calls it). */
export function setVersionLabel(name, label, p = state) {
    const v = versionOf(name, p);
    if (v) v.label = String(label || '').trim() || name;
}

function dropBlocks(p, gone) {
    const prune = (list) => (list || []).filter(b => !gone(b)).map(b => {
        if (!b.versions) return b;
        const inner = prune(b.versions);
        const out = { ...b, versions: inner };
        if (!inner.length) delete out.versions;
        return out;
    });
    eachHolder(p, holder => { if (holder.versions) holder.versions = prune(holder.versions); });
}

/** Removes from macro `macroName`'s definition (a library's too: saved there) its blocks for name:value (value null: any). */
export function dropFromMacro(macroName, name, value = null, p = state) {
    const m = (p.macros || {})[macroName];
    if (!m) return;
    const gone = (b) => b.name === name && (value === null || b.value === value);
    const prune = (list) => (list || []).filter(b => !gone(b)).map(b => {
        if (!b.versions) return b;
        const inner = prune(b.versions);
        const out = { ...b, versions: inner };
        if (!inner.length) delete out.versions;
        return out;
    });
    forEachElementDeep(m.children || [], el => {
        if (el.versions) { el.versions = prune(el.versions); if (!el.versions.length) delete el.versions; }
        (Array.isArray(el.overrides) ? el.overrides : []).forEach(o => {
            if (typeof o.body !== 'string') return;
            try { const t = splitNotes(o.body); o.body = joinNotes(t.text, prune(t.versions)); } catch (e) { /* plain text */ }
        });
    });
}
