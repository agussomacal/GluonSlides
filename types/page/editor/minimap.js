// ============================================================
// types/page/editor/minimap.js — A page's minimap, the top of its
// sidebar (what the slides' thumbnails are to slides): the whole page
// drawn small, a frame on the part the canvas shows. A click or a drag
// on it scrolls the canvas there; scrolling the canvas moves the frame.
//
//   renderMinimap(host, view)   drawn in host; view: the canvas's
//                               geometry { scale, margin } (index.js)
//   redrawMinimap()             its objects again (an edit on the canvas)
//   updateMinimapFrame()        the frame where the canvas is scrolled
// ============================================================

import { state } from '../../../core/state.js';
import { buildStaticElement } from '../../../core/render.js';
import { withSlideContext, contextForSlide } from '../../../core/fields.js';

const MAX_SHARE = 0.6; // of the sidebar's height, at most: the outline goes under it

let geometry = { scale: () => 1, margin: 28 };

const workspace = () => document.getElementById('workspace-area');
const minimap = () => document.querySelector('#slides-thumb-list .page-minimap');

/** The minimap's scale: the sidebar's width, or less for a long page (it fits MAX_SHARE of the height). */
function minimapScale(box, sidebar) {
    const W = state.slideWidth || 1200;
    const H = Math.max(1, state.slideHeight || 1);
    const byWidth = (box.clientWidth || 180) / W;
    const room = (sidebar && sidebar.clientHeight ? sidebar.clientHeight : 600) * MAX_SHARE;
    return Math.min(byWidth, room / H);
}

/** The page's objects, drawn into the scaler. */
function drawObjects(scaler) {
    scaler.innerHTML = '';
    const page = state.slides[0];
    if (!page) return;
    withSlideContext(contextForSlide(0), () => {
        (page.elements || []).forEach(el => scaler.appendChild(buildStaticElement(el, 'thumb-element')));
    });
}

/** Draws the minimap in host (the sidebar's list): the page small, the frame on what is shown. */
export function renderMinimap(host, view) {
    if (view) geometry = view;
    const box = document.createElement('div');
    box.className = 'page-minimap';
    box.title = 'The whole page: click or drag to go there';
    box.innerHTML = '<div class="page-minimap-scaler"></div><div class="page-minimap-frame"></div>';
    host.appendChild(box);
    layout(box, host);
    drawObjects(box.querySelector('.page-minimap-scaler'));
    updateMinimapFrame();
    box.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        box.setPointerCapture(e.pointerId);
        goTo(box, e);
        const move = (ev) => goTo(box, ev);
        const up = () => {
            box.removeEventListener('pointermove', move);
            box.removeEventListener('pointerup', up);
            box.removeEventListener('pointercancel', up);
        };
        box.addEventListener('pointermove', move);
        box.addEventListener('pointerup', up);
        box.addEventListener('pointercancel', up);
    });
}

/** Its size from the page's (the sidebar or the page changed). */
function layout(box, host) {
    const s = minimapScale(box, host);
    box.dataset.scale = String(s);
    box.style.height = `${Math.ceil((state.slideHeight || 1) * s)}px`;
    const scaler = box.querySelector('.page-minimap-scaler');
    scaler.style.width = `${state.slideWidth}px`;
    scaler.style.height = `${state.slideHeight}px`;
    scaler.style.transform = `scale(${s})`;
    scaler.style.left = `${Math.max(0, Math.round((box.clientWidth - state.slideWidth * s) / 2))}px`;
}

/** Its objects again, and its size (after an edit on the canvas). */
export function redrawMinimap() {
    const box = minimap();
    if (!box) return;
    layout(box, box.parentElement);
    drawObjects(box.querySelector('.page-minimap-scaler'));
    updateMinimapFrame();
}

/** The sidebar's size changed. */
export function fitMinimap() {
    const box = minimap();
    if (!box) return;
    layout(box, box.parentElement);
    updateMinimapFrame();
}

/** The part of the page the canvas shows, in page units: { top, height }. */
export function shownPart() {
    const ws = workspace();
    const s = geometry.scale() || 1;
    if (!ws) return { top: 0, height: 0 };
    return { top: Math.max(0, (ws.scrollTop - geometry.margin) / s), height: ws.clientHeight / s };
}

/** The frame on the part the canvas shows. */
export function updateMinimapFrame() {
    const box = minimap();
    if (!box) return;
    const s = Number(box.dataset.scale) || 0;
    const frame = box.querySelector('.page-minimap-frame');
    const { top, height } = shownPart();
    const H = state.slideHeight || 1;
    const y0 = Math.min(top, H);
    const y1 = Math.min(top + height, H);
    frame.style.left = box.querySelector('.page-minimap-scaler').style.left;
    frame.style.width = `${state.slideWidth * s}px`;
    frame.style.top = `${y0 * s}px`;
    frame.style.height = `${Math.max(4, (y1 - y0) * s)}px`;
    frame.hidden = top >= H; // scrolled past the page's end
}

/** Scrolls the canvas so the point under the pointer is in the middle of what is shown. */
function goTo(box, e) {
    const ws = workspace();
    const s = Number(box.dataset.scale) || 0;
    if (!ws || !s) return;
    const y = (e.clientY - box.getBoundingClientRect().top) / s;
    const { height } = shownPart();
    ws.scrollTop = Math.max(0, geometry.margin + (y - height / 2) * geometry.scale());
    updateMinimapFrame();
}
