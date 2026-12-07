// ============================================================
// elements/figure/figure.render.js — Drawing a figure: its picture,
// or a placeholder until it has one. Only the render context
// (core/draw.js).
// ============================================================

import { escapeHtml } from '../../core/draw.js';

/** The picture's URL ('' none yet): the project's copy, else the original's; on a dark background its dark version, when it has one. */
const srcOf = (el, rx) => rx.image((el.fileDark && rx.tone && rx.tone(el) === 'dark') ? el.fileDark : (el.filePath || el.originalPath || ''));

export const FigureRender = {
    className: 'element-shape', // the box's class (text-styles.css)
    renderDom(domEl, el, { rx }) {
        domEl.style.display = 'flex';
        domEl.style.flexDirection = 'column';
        domEl.style.alignItems = 'center';
        domEl.style.justifyContent = 'center';
        domEl.style.overflow = 'hidden';

        const src = srcOf(el, rx);
        if (src) {
            domEl.innerHTML = `<img src="${escapeHtml(src)}" style="width: 100%; height: 100%; object-fit: contain; pointer-events: none;" />`;
        } else {
            domEl.innerHTML = `
                <div style="text-align: center; pointer-events: none; padding: 10px;">
                    <span style="font-size: 28px; display: block; margin-bottom: 6px;">🖼️</span>
                    <span style="font-size: 13px; font-weight: 500; color: var(--text-muted);">Drop / Browse Figure</span>
                </div>`;
        }
        return Boolean(src);
    },

    exportInner(el, { rx }) {
        const src = srcOf(el, rx);
        if (src) {
            return `<img src="${escapeHtml(src)}" style="width:100%; height:100%; object-fit:contain;" />`;
        }
        return `<div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-family:sans-serif;">[Figure Placeholder]</div>`;
    },
};
