// ============================================================
// elements/columns/columns.render.js — Drawing columns: a grid, each
// column a Markdown box. Only the render context (core/draw.js).
// ============================================================

import { columnsOf } from './columns.lang.js';

const VALIGN = { top: 'flex-start', center: 'center', bottom: 'flex-end' };

/** Each column's share of the width left by the gaps. */
export function shares(el) {
    const cols = columnsOf(el);
    const total = cols.reduce((s, c) => s + (Number(c.width) > 0 ? Number(c.width) : 1), 0) || 1;
    return cols.map(c => (Number(c.width) > 0 ? Number(c.width) : 1) / total);
}

/** The columns' DOM: a grid, each column a Markdown box. */
export function buildColumns(domEl, el, rx, { editing = -1 } = {}) {
    const cols = columnsOf(el);
    const grid = document.createElement('div');
    grid.className = 'gl-columns';
    grid.style.gridTemplateColumns = shares(el).map(f => `${(f * 1000).toFixed(1)}fr`).join(' ');
    grid.style.columnGap = `${Number(el.gap) || 0}px`;
    cols.forEach((c, i) => {
        const col = document.createElement('div');
        col.className = 'gl-column';
        col.dataset.column = String(i);
        col.style.justifyContent = VALIGN[c.valign || 'top'] || 'flex-start';
        col.style.textAlign = c.align || 'left';
        if (el.divider === 'line' && i > 0) {
            col.style.borderLeft = `${Math.max(1, Math.round((Number(el.fontSize) || 32) / 16))}px solid ${rx.color(el.dividerColor || el.fontColor || '#94a3b8')}`;
            col.style.paddingLeft = `${Math.round((Number(el.gap) || 0) / 2)}px`;
            col.style.marginLeft = `-${Math.round((Number(el.gap) || 0) / 2)}px`;
        }
        const inner = document.createElement('div');
        inner.className = 'gl-column-text';
        if (i === editing) {
            inner.contentEditable = 'true';
            inner.innerText = c.content || '';
            col.classList.add('gl-column-editing');
        } else {
            try {
                rx.markdown(inner, c.content || '');
            } catch (e) {
                inner.textContent = c.content || '';
            }
        }
        col.appendChild(inner);
        grid.appendChild(col);
    });
    domEl.replaceChildren(grid);
    return grid;
}

export const ColumnsRender = {
    className: 'element-columns', // the box's class (text-styles.css)
    renderDom(domEl, el, { rx }) {
        domEl.style.fontSize = `${el.fontSize}px`;
        domEl.style.fontFamily = rx.font(el.fontFamily);
        domEl.style.color = el.fontColor;
        buildColumns(domEl, el, rx);
    },

    exportInner(el, { rx }) {
        const div = document.createElement('div');
        buildColumns(div, el, rx);
        return div.innerHTML;
    },
};
