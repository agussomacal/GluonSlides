// ============================================================
// ui/preview.js — ▶ Preview for a page or a site: the one-file export
// (export/bundle.js) as it is now, saved or not, full screen in the app
// without writing anything. Links between the files work inside it
// (Back too); an address outside opens in the browser.
//
//   ▶ Preview (toolbar) / F5           a page: from the top; a site: the
//                                      selected page, else its home
//   Full · Tablet · Phone (bar)        the width it is seen at
//   Esc / ✕                            back to the editor
// ============================================================

import { state } from '../core/state.js';
import { bundleOpenProject } from '../export/index.js';
import { matches } from '../core/shortcuts.js';
import { followLink } from '../editor/links.js';
import { escapeHtml } from '../core/render.js';
import { pageHook } from '../editor/docEditor.js';

const WIDTHS = [['full', 'Full', null], ['tablet', 'Tablet', 820], ['phone', 'Phone', 390]];
let overlay = null;
let enteredFullscreen = false;

export function isPreviewing() {
    return overlay !== null;
}

const canPreview = () => ['page', 'site'].includes(state.docType);

function frame() {
    return overlay && overlay.querySelector('.preview-frame');
}

/** The width the file is seen at (null: the whole window). */
function setWidth(key) {
    if (!overlay) return;
    const [, , px] = WIDTHS.find(w => w[0] === key) || WIDTHS[0];
    const stage = overlay.querySelector('.preview-stage');
    stage.style.width = px ? `${px}px` : '100%';
    stage.classList.toggle('framed', Boolean(px));
    overlay.querySelectorAll('[data-preview-width]').forEach(b => b.classList.toggle('on', b.dataset.previewWidth === key));
    overlay.dataset.width = key;
}

/** Opens the preview. */
export async function startPreview() {
    if (overlay || !canPreview()) return;
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); // a text being typed in: kept
    overlay = document.createElement('div');
    overlay.id = 'preview-overlay';
    overlay.innerHTML = `<div class="preview-bar">
            <span class="preview-title">Preview · ${escapeHtml(state.projectName || '')}</span>
            <span class="preview-widths">${WIDTHS.map(([key, label]) => `<button type="button" data-preview-width="${key}">${label}</button>`).join('')}</span>
            <button type="button" class="preview-close" title="Back to the editor (Esc)">✕</button>
        </div>
        <div class="preview-area"><div class="preview-stage"><div class="present-loading">Preparing the preview…</div></div></div>
        <div class="preview-note" role="status"></div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.preview-close').addEventListener('click', stopPreview);
    overlay.querySelectorAll('[data-preview-width]').forEach(b => b.addEventListener('click', () => { setWidth(b.dataset.previewWidth); focusFrame(); }));
    setWidth('full');
    // full screen must be asked for during the click / key press itself
    enteredFullscreen = false;
    if (overlay.requestFullscreen) overlay.requestFullscreen().then(() => { enteredFullscreen = true; }, () => { /* the window */ });
    try {
        const { html, warnings } = await bundleOpenProject({ localAssets: true }, { start: pageHook('previewStart') || null });
        if (!overlay) return; // closed meanwhile
        if (!html) throw new Error(warnings.join('\n') || 'nothing to show');
        const f = document.createElement('iframe');
        f.className = 'preview-frame';
        f.title = 'Preview';
        f.setAttribute('allow', 'fullscreen');
        f.srcdoc = html;
        f.addEventListener('load', focusFrame);
        overlay.querySelector('.preview-stage').replaceChildren(f);
        if (warnings.length) say(warnings.join(' · '), 6000);
    } catch (e) {
        stopPreview();
        alert(`Could not show the preview: ${e.message}`);
    }
}

function focusFrame() {
    const f = frame();
    if (f && f.contentWindow) f.contentWindow.focus();
}

function say(text, ms = 2600) {
    const note = overlay && overlay.querySelector('.preview-note');
    if (!note) return;
    note.textContent = text;
    note.classList.add('show');
    clearTimeout(say.timer);
    say.timer = setTimeout(() => note.classList.remove('show'), ms);
}

/** Back to the editor. */
export function stopPreview() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
}

// From the file shown: Esc on its first page, an address outside, a link the file can't follow.
window.addEventListener('message', (e) => {
    const f = frame();
    if (!f || e.source !== f.contentWindow || !e.data) return;
    const m = e.data;
    if (m.type === 'gluon-exit') stopPreview();
    else if (m.type === 'gluon-link' && typeof m.target === 'string') {
        if (/^gluon:/i.test(m.target)) { stopPreview(); followLink(m.target); } // a guided show: in the editor
        else if (/^[a-z][\w+.-]*:/i.test(m.target)) followLink(m.target);
        else say(`Not in this preview: ${m.target}`);
    }
});

document.addEventListener('fullscreenchange', () => {
    if (overlay && enteredFullscreen && !document.fullscreenElement) stopPreview();
});

window.addEventListener('keydown', (e) => {
    if (overlay) {
        if (e.key === 'Escape') { e.preventDefault(); stopPreview(); }
        return;
    }
    if (!canPreview() || !(matches(e, 'presentStart') || matches(e, 'presentHere'))) return;
    const editor = document.getElementById('editor-view');
    if (!editor || !editor.classList.contains('active')) return;
    e.preventDefault();
    startPreview();
});
