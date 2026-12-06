// ============================================================
// elements/stepper/stepper.render.js — Drawing a scroll stepper: in the
// editor a band down the page, a mark where each step starts, a tag
// saying what it moves; nothing on the published page but an invisible
// box the page's script measures (types/page/export.js). Pure.
// ============================================================

import { escapeHtml } from '../../core/draw.js';
import { parseTracks } from '../../core/liveEngine.js';
import { stepperSteps, stepperSpec } from '../../core/stepper.js';

/** Its lines as text ("k: 0.5 → 4"). */
export function trackLines(el) {
    return parseTracks(el.tracks).filter(t => !t.error).map(t => (t.formula !== undefined ? `${t.name} = ${t.formula}` : `${t.name}: ${t.from} → ${t.to}`));
}

export const StepperRender = {
    className: 'element-stepper', // the box's class (style.css)
    renderDom(domEl, el, ctx) {
        domEl.style.backgroundColor = 'transparent';
        domEl.style.borderWidth = '0px';
        if (!ctx || ctx.context !== 'canvas') { domEl.style.display = 'none'; return; }
        const n = stepperSteps(el);
        const h = Number(el.height) || 0;
        const marks = Array.from({ length: n }, (_, i) => `
            <div class="stepper-mark${i ? '' : ' first'}" style="top:${(h * i) / n}px"><span>step ${i + 1}</span></div>`).join('');
        const lines = trackLines(el);
        const what = lines.length ? ` · ${lines.slice(0, 2).join(', ')}${lines.length > 2 ? '…' : ''}` : '';
        domEl.innerHTML = `<div class="stepper-frame"></div>${marks}
            <span class="stepper-tag" title="A scroll stepper: as the reader scrolls through it, its steps go by (objects in it with Appears at step) and its variables move">⇅ ${n} step${n > 1 ? 's' : ''}${el.pin === 'yes' ? ' · pinned' : ''}${escapeHtml(what)}</span>`;
    },

    // on the page: an invisible box, measured as the reader scrolls
    exportStyle: () => 'visibility:hidden; pointer-events:none;',
    exportInner: () => '',
    exportAttrs: (el) => ` data-glstepper="${escapeHtml(JSON.stringify(stepperSpec(el)))}"`,
};
