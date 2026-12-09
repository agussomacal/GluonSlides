// ============================================================
// elements/slider/slider.render.js — Drawing a slider: its label, the
// range input at the variable's value, and the value shown. Only the
// render context (core/draw.js); it moves on the canvas (slider.js),
// while presenting and in an export (core/liveEngine.js).
// ============================================================

import { escapeHtml } from '../../core/draw.js';
import { formatValue } from '../../core/liveEngine.js';

const num = (v, d) => (v === '' || v === undefined || v === null || !Number.isFinite(Number(v)) ? d : Number(v));

/** The slider's markup at `value`. */
function markup(el, value, rx) {
    const name = String(el.var || 'a');
    const fs = num(el.fontSize, 28);
    const accent = rx.color(el.accent) || el.accent || '#2563eb';
    const label = el.label ? rx.markdownHtml(el.label) : '';
    const shown = el.showValue === 'no' ? '' : `<span class="gl-var gl-slider-value" data-glvar="${escapeHtml(name)}"${el.format ? ` data-glfmt="${escapeHtml(el.format)}"` : ''}>${escapeHtml(formatValue(value, el.format))}</span>`;
    return `<div class="gl-slider" style="position:absolute; inset:0; display:flex; align-items:center; gap:${fs * 0.5}px; font-size:${fs}px;">
        ${label ? `<span class="gl-slider-label">${label}</span>` : ''}
        <input type="range" data-glslider="${escapeHtml(name)}" min="${num(el.min, 0)}" max="${num(el.max, 1)}" step="${num(el.increment, 0.01) || 'any'}" value="${value}"
               style="flex:1; min-width:0; accent-color:${escapeHtml(accent)}; height:${fs * 0.9}px; cursor:pointer;">
        ${shown}
    </div>`;
}

export const SliderRender = {
    className: 'element-slider', // the box's class (text-styles.css)
    renderDom(domEl, el, { rx, context }) {
        domEl.style.fontFamily = rx.font(el.fontFamily);
        domEl.style.color = el.fontColor;
        const value = num(rx.vars()[el.var], rx.inputStart(el));
        domEl.innerHTML = markup(el, value, rx);
        if (context !== 'canvas') {
            const input = domEl.querySelector('input');
            input.disabled = true;
            input.style.pointerEvents = 'none';
        }
    },

    exportStyle(el, { rx }) {
        return `font-family:${rx.font(el.fontFamily)}; color:${el.fontColor};`;
    },

    exportInner(el, { rx }) {
        return markup(el, rx.inputStart(el), rx);
    },
};
