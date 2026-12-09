// ============================================================
// elements/inputs/inputs.render.js — Drawing the inputs (checkbox,
// number box, text box, choice): a label and the control at the
// variable's value. Only the render context (core/draw.js); they work
// on the canvas (inputs.js), while presenting and in an export
// (core/liveEngine.js).
// ============================================================

import { escapeHtml } from '../../core/draw.js';

/** Label + control, laid out in the box. */
function frame(el, rx, control, { column = false } = {}) {
    const fs = Number(el.fontSize) || 28;
    const label = el.label ? `<span class="gl-input-label">${rx.markdownHtml(el.label)}</span>` : '';
    return `<div class="gl-input" style="position:absolute; inset:0; display:flex; ${column ? 'flex-direction:column; align-items:stretch;' : 'align-items:center;'} gap:${fs * 0.4}px; font-size:${fs}px;">${label}${control}</div>`;
}


const accentStyle = (el, rx) => `accent-color:${escapeHtml(rx.color(el.accent) || el.accent || '#2563eb')};`;
/** The variable's value now, else where the input starts. */
const current = (el, rx) => { const v = rx.vars()[el.var]; return v === undefined ? rx.inputStart(el) : v; };
const exportStyle = (el, { rx }) => `font-family:${rx.font(el.fontFamily)}; color:${el.fontColor};`;

function renderBox(domEl, el, rx) {
    domEl.style.fontFamily = rx.font(el.fontFamily);
    domEl.style.color = el.fontColor;
}


const checkboxMarkup = (el, on, rx) => {
    const fs = Number(el.fontSize) || 28;
    const label = el.label ? rx.markdownHtml(el.label) : '';
    return `<label class="gl-input gl-checkbox" style="position:absolute; inset:0; display:flex; align-items:center; gap:${fs * 0.4}px; font-size:${fs}px; cursor:pointer;">
        <input type="checkbox" data-glinput="${escapeHtml(el.var || 'show')}" data-gltype="bool" ${on ? 'checked' : ''} style="width:${fs * 0.9}px; height:${fs * 0.9}px; margin:0; ${accentStyle(el, rx)}">
        <span class="gl-input-label">${label}</span></label>`;
};


const numberMarkup = (el, v, rx) => frame(el, rx, `<input type="number" data-glinput="${escapeHtml(el.var || 'n')}" data-gltype="number" value="${escapeHtml(v)}"${el.min !== undefined && el.min !== '' ? ` min="${el.min}"` : ''}${el.max !== undefined && el.max !== '' ? ` max="${el.max}"` : ''} step="${el.increment || 'any'}"
    style="flex:1; min-width:0; font:inherit; padding:0.1em 0.3em; border:1px solid currentColor; border-radius:0.2em; background:transparent; color:inherit; ${accentStyle(el, rx)}">`);


const textMarkup = (el, v, rx) => frame(el, rx, `<input type="text" data-glinput="${escapeHtml(el.var || 'name')}" data-gltype="text" value="${escapeHtml(v)}" spellcheck="false"
    style="flex:1; min-width:0; font:inherit; padding:0.1em 0.3em; border:1px solid currentColor; border-radius:0.2em; background:transparent; color:inherit;">`);


function choiceMarkup(el, v, rx) {
    const many = el.multiple === 'yes';
    const opts = rx.choiceOptions(el);
    const picked = new Set(Array.isArray(v) ? v : [v]);
    const options = opts.map(o => `<option value="${escapeHtml(o)}" ${picked.has(o) ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('');
    return frame(el, rx, `<select data-glinput="${escapeHtml(el.var || 'choice')}" data-gltype="${many ? 'choices' : 'choice'}" ${many ? `multiple size="${Math.max(2, Math.min(opts.length, 8))}"` : ''}
        style="flex:1; min-width:0; font:inherit; padding:0.1em 0.2em; border:1px solid currentColor; border-radius:0.2em; background:transparent; color:inherit; ${accentStyle(el, rx)}">${options}</select>`, { column: many });
}


/** One input's drawing: markup(el, value, rx); not usable off the canvas. */
const input = (className, markup, valueOf = (v) => v) => ({
    className, // the box's class (text-styles.css)
    renderDom(domEl, el, { rx, context }) {
        renderBox(domEl, el, rx);
        domEl.innerHTML = markup(el, valueOf(current(el, rx)), rx);
        if (context !== 'canvas') domEl.querySelectorAll('[data-glinput]').forEach(n => { n.disabled = true; n.style.pointerEvents = 'none'; });
    },
    exportStyle,
    exportInner: (el, { rx }) => markup(el, valueOf(rx.inputStart(el)), rx),
});

export const CheckboxRender = input('element-checkbox', checkboxMarkup, Boolean);
export const NumberboxRender = input('element-numberbox', numberMarkup);
export const TextboxRender = input('element-textbox', textMarkup);
export const ChoiceRender = input('element-choice', choiceMarkup);
