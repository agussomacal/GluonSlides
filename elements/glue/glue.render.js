// ============================================================
// elements/glue/glue.render.js — Drawing glue: a frame and its name in
// the editor only; nothing when presenting or exported (what hangs from
// it is placed by core/layouts.js). Pure: it needs nothing of the project.
// ============================================================

import { escapeHtml } from '../../core/draw.js';
import { GLUE_DEFAULTS } from '../../core/gl/glue.js';

const get = (el, k) => (el[k] !== undefined && el[k] !== '' ? el[k] : GLUE_DEFAULTS[k]);

export const GlueRender = {
    className: 'element-glue', // the box's class (text-styles.css)
    renderDom(domEl, el, ctx) {
        domEl.style.backgroundColor = 'transparent';
        domEl.style.borderWidth = '0px';
        if (!ctx || ctx.context !== 'canvas') { domEl.style.display = 'none'; return; }
        const down = get(el, 'dir') !== 'right';
        domEl.classList.toggle('glue-down', down);
        const name = el.name || `glue ${el.id ?? ''}`;
        domEl.innerHTML = `<div class="glue-frame"></div><span class="glue-tag">${down ? '↓' : '→'} ${escapeHtml(name)}</span>`;
    },

    exportStyle() { return 'display:none;'; },
    exportInner() { return ''; },
};
