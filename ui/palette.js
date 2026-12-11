// ============================================================
// ui/palette.js — The search box (Ctrl+K, or the field at the top
// right): type a few letters, get what is closest — an object to add,
// a "Show me how" tour, a command, a place, a slide, a named object, a
// variable, a macro — and Enter runs it. What it finds comes from
// sources (ui/paletteSources.js: addPaletteSource), asked each time it
// opens; core/fuzzy.js ranks them, and what you pick often comes first.
// Starting with "help", "how" or "show me" lists only the tours.
//
//   An entry: { kind, icon, title, hint, keywords, run }
//
//   addPaletteSource(fn)    fn() -> [entries] (only those that apply now)
//   openPalette(query)      opens it (with some text already typed)
//   paletteEntries(query)   what it would list (tests)
// ============================================================

import { rank } from '../core/fuzzy.js';
import { pref, setPref } from '../core/prefs.js';
import { matches, keysFor, display } from '../core/shortcuts.js';
import { escapeHtml } from '../core/render.js';
import { EVENT, emit, on } from '../core/events.js';

const sources = [];
const MAX = 60;
const TOURS_ONLY = /^\s*(help|how(\s+to|\s+do\s+i)?|show\s+me(\s+how)?|\?)(\s+|$)/i;

/** Adds a source of entries: fn() -> [entries]. */
export function addPaletteSource(fn) {
    sources.push(fn);
}

const idOf = (e) => `${e.kind}:${e.title}`;

function collect() {
    const used = pref('paletteUse', {}) || {};
    return sources.flatMap(fn => {
        try { return fn() || []; } catch (e) { console.warn('palette source:', e); return []; }
    }).map(e => ({ ...e, boost: Math.min(18, (used[idOf(e)] || 0) * 3) }));
}

/** What `query` lists, best first. */
export function paletteEntries(query = '') {
    let all = collect();
    let q = String(query);
    const m = TOURS_ONLY.exec(q);
    if (m) {
        all = all.filter(e => e.kind === 'Show me how');
        q = q.slice(m[0].length);
    }
    return rank(q, all).slice(0, MAX);
}

function remember(entry) {
    const used = { ...(pref('paletteUse', {}) || {}) };
    used[idOf(entry)] = (used[idOf(entry)] || 0) + 1;
    setPref('paletteUse', used);
}

// ---------- the box ----------

let box = null;
let shown = [];
let at = 0;
// opened for one thing (right-click → Add here → Search): { only(entry), pick(entry), placeholder }
let mode = null;
const PLACEHOLDER = 'Add, do, find, or how to… (table, present, a slide\'s name, how languages)';

function list() {
    return box.querySelector('.palette-list');
}

function draw() {
    const q = box.querySelector('.palette-input').value;
    shown = mode ? rank(q, collect().filter(mode.only)).slice(0, MAX) : paletteEntries(q);
    at = Math.min(at, Math.max(0, shown.length - 1));
    list().innerHTML = shown.length
        ? shown.map((e, i) => `
            <li class="palette-item${i === at ? ' active' : ''}" data-i="${i}" role="option" aria-selected="${i === at}">
                <span class="palette-icon">${escapeHtml(e.icon || '•')}</span>
                <span class="palette-title">${escapeHtml(e.title)}</span>
                <span class="palette-hint">${escapeHtml(e.hint || '')}</span>
                <span class="palette-kind">${escapeHtml(e.kind)}</span>
            </li>`).join('')
        : `<li class="palette-empty">Nothing for “${escapeHtml(q)}”. Try a word such as table, present, style, or “how languages”.</li>`;
    const active = list().querySelector('.active');
    if (active) active.scrollIntoView({ block: 'nearest' });
}

export function closePalette() {
    if (box) box.classList.remove('show');
    mode = null;
}

async function choose(i) {
    const entry = shown[i];
    if (!entry) return;
    const pick = mode && mode.pick;
    closePalette();
    remember(entry);
    // the box gone before it runs: shortcuts and dialogs see the window as usual
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    await new Promise(r => setTimeout(r, 0));
    try { await (pick ? pick(entry) : entry.run()); } catch (e) { console.error('palette:', e); }
}

function make() {
    box = document.createElement('div');
    box.id = 'palette';
    box.className = 'palette-backdrop';
    box.innerHTML = `
        <div class="palette" role="dialog" aria-label="Search">
            <input class="palette-input" type="text" spellcheck="false" autocomplete="off" placeholder="Add, do, find, or how to… (table, present, a slide's name, how languages)">
            <ul class="palette-list" role="listbox"></ul>
            <div class="palette-foot">↑ ↓ choose · Enter · Esc · “how …” for the tours</div>
        </div>`;
    document.body.appendChild(box);
    const input = box.querySelector('.palette-input');
    input.addEventListener('input', () => { at = 0; draw(); });
    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (shown.length) at = (at + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
            draw();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            choose(at);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            closePalette();
        }
    });
    box.addEventListener('mousedown', (e) => { if (e.target === box) closePalette(); });
    list().addEventListener('mousemove', (e) => {
        const li = e.target.closest('[data-i]');
        if (li && Number(li.dataset.i) !== at) { at = Number(li.dataset.i); draw(); }
    });
    list().addEventListener('click', (e) => {
        const li = e.target.closest('[data-i]');
        if (li) choose(Number(li.dataset.i));
    });
}

/**
 * Opens the box, `query` already typed. For one thing: `only(entry)` the
 * entries listed, `pick(entry)` instead of running the one chosen.
 */
export function openPalette(query = '', { only = null, pick = null, placeholder = null } = {}) {
    if (!box) make();
    mode = only ? { only, pick } : null;
    const input = box.querySelector('.palette-input');
    input.placeholder = placeholder || PLACEHOLDER;
    input.value = query;
    at = 0;
    box.classList.add('show');
    emit(EVENT.paletteOpened);
    draw();
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
}

// ---------- the field at the top right, and Ctrl+K ----------

/** The field in the tab bar that opens the box (shown with the tabs). */
export function initPalette() {
    if (document.getElementById('palette-field')) return;
    const field = document.createElement('button');
    field.type = 'button';
    field.id = 'palette-field';
    field.className = 'palette-field';
    field.title = 'Find anything: an object to add, a command, a slide, a named object, a variable, or how to do something';
    const keys = () => (keysFor('palette')[0] ? display(keysFor('palette')[0]) : '');
    field.innerHTML = `<span class="palette-field-icon">🔍</span><span class="palette-field-text">Search, add, do, how to…</span><kbd></kbd>`;
    field.querySelector('kbd').textContent = keys();
    field.addEventListener('click', () => openPalette());
    document.body.appendChild(field);
    window.addEventListener('keydown', (e) => {
        if (!matches(e, 'palette')) return;
        e.preventDefault();
        e.stopPropagation();
        if (box && box.classList.contains('show')) closePalette();
        else openPalette();
    }, true);
    // the shortcut shown follows a change in Help → Keyboard shortcuts
    const refresh = () => { field.querySelector('kbd').textContent = keys(); };
    field.addEventListener('mouseenter', refresh);
    on(EVENT.paletteOpened, refresh);
}
