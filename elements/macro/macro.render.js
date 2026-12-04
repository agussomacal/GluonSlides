// ============================================================
// elements/macro/macro.render.js — Drawing a macro instance: its
// definition's elements (with the instance's overrides and extras) laid
// out in the definition's frame and scaled to the instance, like a
// group. Only the render context (core/draw.js).
// ============================================================

import { escapeHtml } from '../../core/draw.js';
import { createGroupFrame } from '../group/group.render.js';

function frameFor(el, macro) {
    return createGroupFrame({
        width: el.width, height: el.height,
        frameWidth: macro.width, frameHeight: macro.height,
    });
}

export const MacroRender = {
    className: 'element-macro', // the box's class (text-styles.css)
    /** Returns what rx.instance(el) gave (the editor adds its marks). */
    renderDom(domEl, el, { rx }) {
        domEl.style.backgroundColor = 'transparent';
        domEl.style.borderWidth = '0px';
        const inst = rx.instance(el);
        if (inst.error) {
            domEl.classList.add('macro-missing');
            domEl.innerHTML = `<div class="macro-placeholder">⚠ ${escapeHtml(inst.error)}</div>`;
            return inst;
        }
        const frame = frameFor(el, inst.macro);
        rx.insideMacro(el.ref, () => {
            inst.children.forEach(child => frame.appendChild(rx.element(child, 'group-child')));
        });
        domEl.appendChild(frame);
        return inst;
    },

    exportInner(el, { rx }) {
        const { macro, children, error } = rx.instance(el);
        if (error) return '';
        const sx = el.width / (macro.width || 1);
        const sy = el.height / (macro.height || 1);
        return `<div style="position:absolute; left:0; top:0; width:${macro.width}px; height:${macro.height}px;`
            + ` transform:scale(${sx}, ${sy}); transform-origin:0 0;">${rx.insideMacro(el.ref, () => children.map(rx.elementHtml).join(''))}</div>`;
    },
};
