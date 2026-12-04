// ============================================================
// elements/button/button.render.js — Drawing a button: its shape (the
// fill and border on an inner layer, as a shape's) with the label in
// the middle. Exported it can be focused (Tab) and pressed with Enter
// or Space (export/links.js), and looks hovered and pressed
// (text-styles.css .gl-button).
// ============================================================

import { escapeHtml } from '../../core/draw.js';

function radius(el) {
    if (el.shape === 'ellipse') return '50%';
    if (el.shape === 'pill') return '9999px';
    if (el.shape === 'rect') return '0';
    return `${Math.round(Math.min(Number(el.height) || 0, Number(el.width) || 0) * 0.18)}px`;
}

/** The button's inner layer: shape, colours, label. */
function markup(el, rx) {
    const style = `background-color:${el.bg}; border:${el.borderWidth}px ${el.borderStyle} ${el.borderCol}; border-radius:${radius(el)};`
        + `color:${el.fontColor}; font-size:${Number(el.fontSize) || 32}px; font-family:${rx.font(el.fontFamily)};`;
    return `<div class="gl-button" role="button" tabindex="0" style="${escapeHtml(style)}"><span class="gl-button-label">${rx.markdownHtml(el.content || '')}</span></div>`;
}

export const ButtonRender = {
    className: 'element-button', // the box's class (text-styles.css)
    renderDom(domEl, el, { rx }) {
        domEl.style.backgroundColor = 'transparent';
        domEl.style.borderWidth = '0px';
        domEl.innerHTML = markup(el, rx);
        domEl.querySelector('.gl-button').removeAttribute('tabindex'); // in the editor: not a stop for Tab
    },
    exportStyle() {
        return 'background-color:transparent; border:none;';
    },
    exportInner(el, { rx }) {
        return markup(el, rx);
    },
};
