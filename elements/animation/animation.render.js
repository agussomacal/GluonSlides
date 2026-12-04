// ============================================================
// elements/animation/animation.render.js — Drawing an animation: a chip
// saying what it moves, in the editor only; presenting and exported it
// is invisible and carries its spec (core/liveEngine.js plays it).
// Pure: it needs nothing of the project.
// ============================================================

import { escapeHtml } from '../../core/draw.js';
import { parseTracks } from '../../core/liveEngine.js';

/** What the player is given. */
export const specOf = (el) => ({ tracks: el.tracks || '', duration: el.duration, easing: el.easing || 'linear', repeat: el.repeat || 'once', afterwards: el.afterwards || 'keep' });


/** Its tracks as lines ("t: 0 → 1"), and when it plays. */
export function summary(el) {
    const tracks = parseTracks(el.tracks);
    const lines = tracks.filter(t => !t.error).map(t => (t.formula !== undefined ? `${t.name} = ${t.formula}` : `${t.name}: ${t.from} → ${t.to}`));
    const d = Number(el.duration) > 0 ? `${el.duration} s` : 'no end';
    const rep = el.repeat && el.repeat !== 'once' ? ` · ${el.repeat === 'bounce' ? 'back and forth' : 'loop'}` : '';
    return { lines, when: `${d}${rep}${Number(el.step) > 1 ? ` · from step ${el.step}` : ''}` };
}


function chipMarkup(el) {
    const { lines, when } = summary(el);
    const fs = Math.max(12, Math.min(26, (Number(el.height) || 80) / Math.max(2.4, lines.length + 1.4)));
    return `<div class="gl-animation-chip" style="position:absolute; inset:0; display:flex; flex-direction:column; justify-content:center; gap:2px; padding:4px 10px; font:${fs}px/1.25 ui-monospace, Menlo, monospace; border:2px dashed #7c3aed; border-radius:10px; background:rgba(124,58,237,0.08); color:#6d28d9; overflow:hidden; box-sizing:border-box;">
        <div style="font-weight:700;">▶ ${escapeHtml(lines[0] || 'no variable yet')}</div>
        ${lines.slice(1, 4).map(l => `<div>${escapeHtml(l)}</div>`).join('')}${lines.length > 4 ? '<div>…</div>' : ''}
        <div style="opacity:0.75; font-size:0.85em;">${escapeHtml(when)}</div></div>`;
}


export const AnimationRender = {
    className: 'element-animation', // the box's class (text-styles.css)
    renderDom(domEl, el) {
        domEl.innerHTML = chipMarkup(el);
    },

    // invisible when presenting and in the exports: it only moves its variables
    exportStyle: () => 'display:none;',
    exportInner(el) {
        return `<div data-glanim="${escapeHtml(JSON.stringify(specOf(el)))}"></div>`;
    },
};
