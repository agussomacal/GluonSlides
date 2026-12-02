// ============================================================
// elements/glue/glue.js — Glue: a box or a line that arranges the
// objects hanging from it (core/layouts.js, docs/layouts.md).
//
//   .element.glue id:20 name:body x:96 y:220 width:1728 height:780 dir:right gap:40
//   .element.text id:21 on:body
//
// Seen only while editing (a dashed outline, its direction's arrow):
// never on the slides, in thumbnails or in the export. Unset settings
// are the defaults (core/layouts.js GLUE_DEFAULTS) and aren't written.
// ============================================================

import { state } from '../../core/state.js';
import { ElementRegistry } from '../../core/registry.js';
import { GLUE_DEFAULTS, membersOf } from '../../core/layouts.js';
import { escapeHtml } from '../../core/render.js';

const get = (el, k) => (el[k] !== undefined && el[k] !== '' ? el[k] : GLUE_DEFAULTS[k]);
const isLine = (el) => Number(el.width) < 2 || Number(el.height) < 2;

const GlueElement = {
    type: 'glue',
    label: 'Add Glue',
    icon: '⫶',
    className: 'element-glue',
    category: 'glue',
    boxStyle: false,
    typeLabel: (el) => (isLine(el) ? 'Glue line' : 'Glue box'),

    variants: [
        { id: 'column', label: 'Glue box: a column (objects one under the other)', icon: '⇣', create: 'box', preset: () => ({ dir: 'down' }) },
        { id: 'row', label: 'Glue box: a row (objects side by side)', icon: '⇢', create: 'box', preset: () => ({ dir: 'right' }) },
        { id: 'hline', label: 'Glue line, horizontal (objects hang below it)', icon: '⟶', create: 'drag', preset: () => ({ dir: 'right', align: 'start' }) },
        { id: 'vline', label: 'Glue line, vertical (objects hang to its right)', icon: '⤓', create: 'drag', preset: () => ({ dir: 'down', align: 'start' }) },
    ],

    fromPoints([a, b], variantId) {
        const id = typeof variantId === 'object' && variantId ? variantId.id : variantId;
        const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
        const w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
        if (id === 'hline') return { x: Math.round(x), y: Math.round(a[1]), width: Math.round(Math.max(w, 40)), height: 0, dir: 'right', align: 'start' };
        if (id === 'vline') return { x: Math.round(a[0]), y: Math.round(y), width: 0, height: Math.round(Math.max(h, 40)), dir: 'down', align: 'start' };
        return { x: Math.round(x), y: Math.round(y), width: Math.round(Math.max(w, 40)), height: Math.round(Math.max(h, 40)), dir: id === 'row' ? 'right' : 'down' };
    },

    gl: {
        props: ['x', 'y', 'width', 'height', 'dir', 'align', 'pack', 'gap', 'fit', 'wrap', 'accepts'],
        numericProps: ['x', 'y', 'width', 'height', 'gap'],
        body: null,
    },

    defaults() {
        const s = state.slideWidth / 1920;
        return { type: 'glue', x: 0, y: 0, width: Math.round(800 * s), height: Math.round(600 * s), dir: 'down' };
    },

    renderDom(domEl, el, ctx) {
        domEl.style.backgroundColor = 'transparent';
        domEl.style.borderWidth = '0px';
        if (!ctx || ctx.context !== 'canvas') { domEl.style.display = 'none'; return; }
        const down = get(el, 'dir') !== 'right';
        const line = isLine(el);
        domEl.classList.toggle('glue-line', line);
        domEl.classList.toggle('glue-down', down);
        const name = el.name || `glue ${el.id ?? ''}`;
        domEl.innerHTML = `<div class="glue-frame"></div><span class="glue-tag">${down ? '↓' : '→'} ${escapeHtml(name)}</span>`;
    },

    exportStyle() { return 'display:none;'; },
    exportInner() { return ''; },

    properties(el) {
        const down = get(el, 'dir') !== 'right';
        const sel = (key, options, label, title = '') => `
            <div class="prop-group">
                <label title="${escapeHtml(title)}">${label}</label>
                <select class="prop-control" data-prop="${key}">${options.map(([v, t]) => `<option value="${v}" ${String(get(el, key)) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
            </div>`;
        const line = isLine(el);
        const across = line
            ? (down ? [['start', 'Hang to its right'], ['center', 'Centred on it'], ['end', 'Hang to its left']] : [['start', 'Hang below it'], ['center', 'Centred on it'], ['end', 'Stand on it']])
            : (down ? [['start', 'Left'], ['center', 'Centre'], ['end', 'Right']] : [['start', 'Top'], ['center', 'Middle'], ['end', 'Bottom']]);
        const slide = state.slides[state.currentSlideIndex];
        const n = slide ? membersOf(slide, el).length : 0;
        return `
            <div class="prop-divider"></div>
            <p class="prop-hint">${n ? `<strong>${n}</strong> object${n === 1 ? ' hangs' : 's hang'} from it, in order.` : 'Nothing hangs from it yet: drop objects on it.'} Seen only while editing.</p>
            <div class="prop-row">
                ${sel('dir', [['down', '↓ Down'], ['right', '→ Right']], 'Direction', 'The order objects follow')}
                ${sel('align', across, line ? 'Objects' : 'Align across', 'Where each object sits across the glue')}
            </div>
            <div class="prop-row">
                ${sel('pack', [['start', down ? 'From the top' : 'From the left'], ['center', 'Centred'], ['end', down ? 'At the bottom' : 'At the right'], ['spread', 'Spread out']], 'Along it')}
                <div class="prop-group">
                    <label title="Pixels between objects">Gap</label>
                    <input type="number" class="prop-control" min="0" step="1" value="${Number(get(el, 'gap'))}" data-prop="gap">
                </div>
            </div>
            <div class="prop-row">
                ${sel('fit', [['shrink', 'Shrink if needed'], ['fill', 'Fill it'], ['none', 'Keep their size']], 'Size', 'Too many: shrink them together. Fill: also grow them to the glue')}
                ${sel('wrap', [['no', 'One line'], ['yes', 'A grid']], 'Wrap')}
            </div>
            <div class="prop-group">
                <label title="What new objects go here first: text, media, input, any, or element types">Takes first</label>
                <input type="text" class="prop-control" value="${escapeHtml(el.accepts || '')}" placeholder="any" data-prop="accepts" spellcheck="false">
            </div>`;
    },
};

ElementRegistry.register(GlueElement);
