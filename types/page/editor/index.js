// ============================================================
// types/page/editor/index.js — The page type's editor parts, given to
// the editor (editor/docEditor.js: the contract). A page is one long
// canvas: it fits the workspace's width and scrolls (fitCanvas); the
// sidebar is its outline (its headings: texts starting with #); an
// object can appear when scrolled into view (its step: 2); a new
// object goes where the page is scrolled to (placeNew).
// ============================================================

import { state } from '../../../core/state.js';
import { escapeHtml } from '../../../core/render.js';
import { elementStep } from '../../../core/steps.js';
import { setSelectedElementIndices } from '../../../editor-core/session.js';
import { registerDocEditor } from '../../../editor/docEditor.js';
import { renderEditor } from '../../../editor/editor.js';

const MARGIN = 28; // around the page in the workspace

/** The canvas's scale now (fitCanvas). */
function canvasScale() {
    const canvas = document.getElementById('slide-canvas');
    return Number(canvas && canvas.style.getPropertyValue('--canvas-scale')) || 1;
}

/** The page fills the workspace's width and scrolls down it. */
function fitCanvas(ws, canvas) {
    const W = state.slideWidth, H = state.slideHeight;
    const s = Math.max(0.05, Math.min(1.5, (ws.clientWidth - 2 * MARGIN) / W));
    canvas.style.setProperty('--canvas-scale', String(s));
    canvas.style.left = `${Math.max(MARGIN, Math.round((ws.clientWidth - W * s) / 2))}px`;
    canvas.style.top = `${MARGIN}px`;
    // the scrolled height: the canvas is scaled (a transform), it takes no room itself
    let sizer = ws.querySelector('.page-scroll-sizer');
    if (!sizer) {
        sizer = document.createElement('div');
        sizer.className = 'page-scroll-sizer';
        ws.appendChild(sizer);
    }
    sizer.style.height = `${Math.round(H * s + 2 * MARGIN)}px`;
    return true;
}

/** Its headings, top to bottom: { index, level, text, y } (texts whose first line starts with #). */
export function pageOutline(page) {
    return (page ? page.elements || [] : [])
        .map((el, index) => {
            if (el.type !== 'text') return null;
            const first = String(el.content || '').split('\n').find(l => l.trim()) || '';
            const m = first.trim().match(/^(#{1,6})\s+(.*)$/);
            return m ? { index, level: m[1].length, text: m[2].trim(), y: Number(el.y) || 0 } : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.y - b.y);
}

/** Scrolls the workspace so that y (page units) is near the top. */
function scrollToY(y) {
    const ws = document.getElementById('workspace-area');
    if (ws) ws.scrollTop = Math.max(0, MARGIN + y * canvasScale() - 40);
}

function renderSidebar(list) {
    const heading = document.querySelector('.sidebar-header h3');
    if (heading) heading.textContent = 'Page title';
    const input = document.getElementById('slide-title-input');
    const page = state.slides[0];
    if (input) {
        input.placeholder = 'Page title';
        if (document.activeElement !== input) input.value = page ? page.title || '' : '';
    }
    const items = pageOutline(page);
    list.innerHTML = `<div class="page-outline">
        <div class="page-outline-title">Outline</div>
        ${items.length ? items.map(h => `<button type="button" class="page-outline-item" data-index="${h.index}" style="padding-left: ${8 + (h.level - 1) * 12}px" title="Go to this heading">${escapeHtml(h.text || '(empty)')}</button>`).join('')
        : '<p class="prop-hint">Texts that start with <code>#</code> (a heading) appear here.</p>'}
    </div>`;
    list.querySelectorAll('.page-outline-item').forEach(b => b.addEventListener('click', () => {
        const i = Number(b.dataset.index);
        const el = (state.slides[0] || { elements: [] }).elements[i];
        if (!el) return;
        setSelectedElementIndices([i], i);
        renderEditor();
        scrollToY(Number(el.y) || 0);
    }));
}

/** A new object: at the left margin, a little below the top of what is shown. */
function placeNew() {
    const ws = document.getElementById('workspace-area');
    const top = ws ? Math.max(0, (ws.scrollTop - MARGIN) / canvasScale()) : 0;
    const x = Math.round(state.slideWidth * 0.05);
    const y = Math.round(top + 60);
    return { x, y };
}

function decorateElement(el, domEl) {
    if (elementStep(el) > 1) {
        domEl.dataset.stepLabel = '↓';
        domEl.title = domEl.title || 'Appears when scrolled into view';
    }
}

function panelElement(el) {
    const later = elementStep(el) > 1;
    return `
        <div class="prop-group">
            <label title="On the published page (Export HTML): shown from the start, or fading in when the reader scrolls to it">On the page</label>
            <select class="prop-control" data-prop="step">
                <option value="1"${later ? '' : ' selected'}>Always shown</option>
                <option value="2"${later ? ' selected' : ''}>Appears when scrolled into view</option>
            </select>
        </div>`;
}

function panelPage() {
    return `
        <div class="prop-divider"></div>
        <p class="prop-hint">A page is ${Math.round(state.slideWidth)} wide and as tall as what is on it: put objects lower down and it grows. On a narrower screen the reader sees it scaled down.</p>
        <p class="prop-hint">Select an object and set <strong>On the page</strong> to make it appear when the reader scrolls to it. Texts starting with <code>#</code> make the outline on the left. <strong>HTML</strong> (bottom left) exports the page.</p>`;
}

registerDocEditor('page', {
    renderSidebar,
    fitCanvas,
    placeNew,
    decorateElement,
    panelElement,
    panelPage,
});
