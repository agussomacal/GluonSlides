// ============================================================
// editor/links.js — Following links in the editor (core/links.js): a
// linked object's 🔗 badge on the canvas, Alt+click on a link in a text,
// the panel's Open button, a link clicked while presenting. Another .gl
// opens in a tab (and goes to the object named after #); #name goes to
// that object here; an address opens in the browser; gluon:show/<id>
// runs a guided show (ui/tour.js). A click on a link
// in a text otherwise only selects, as on any object.
// ============================================================

import { state, pyApi } from '../core/state.js';
import { parseLink, resolveLinkPath, findNamed } from '../core/links.js';
import { setSelectedElementIndices } from '../editor-core/session.js';
import { flashSaveIndicator } from '../editor-core/saving.js';
import { pageHook } from './docEditor.js';
import { renderEditor } from './editor.js';

/** Shows the object named `name` in the open document, selected. False: none is. */
export function goToNamed(name) {
    const at = findNamed(state, name);
    if (!at) {
        flashSaveIndicator(`No object named “${name}”`);
        return false;
    }
    pageHook('goToPage', at.page);
    setSelectedElementIndices([at.index], at.index);
    renderEditor();
    pageHook('showElement', state.slides[at.page].elements[at.index]); // a page: scrolled to it
    return true;
}

/** Follows link `target` (core/links.js). */
export async function followLink(target) {
    const link = parseLink(target);
    if (!link) return false;
    if (link.kind === 'app') {
        const show = /^show\/(.+)$/.exec(link.app);
        const { startShow } = await import('../ui/tour.js');
        if (show && document.getElementById('editor-view')?.classList.contains('active') && startShow(show[1])) return true;
        flashSaveIndicator(show ? `Nothing to show for “${show[1]}” here` : `${link.url}: not something the app does`);
        return false;
    }
    if (link.kind === 'url') {
        const api = pyApi();
        if (api && api.open_url && /^https?:/i.test(link.url)) await api.open_url(link.url);
        else window.open(link.url, '_blank', 'noopener');
        return true;
    }
    if (link.kind === 'file') {
        if (!/\.gl$/i.test(link.file)) {
            flashSaveIndicator(`${link.file}: opened from the exported file only`);
            return false;
        }
        if (!state.projectFolder) {
            flashSaveIndicator('Save the project first: links are found from its folder');
            return false;
        }
        const { openProjectByPath } = await import('../ui/project.js');
        await openProjectByPath(resolveLinkPath(state.projectFolder, link.file));
    }
    if (link.anchor) return goToNamed(link.anchor);
    return true;
}

/** The 🔗 badge on a linked object on the canvas: a click follows the link. */
export function linkBadge(el) {
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'link-badge';
    const app = /^gluon:/i.test(String(el.link).trim());
    badge.textContent = app ? '▶' : '🔗';
    badge.title = app ? 'Show me (a guided show in the app)' : `Go to ${el.link}`;
    badge.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); });
    badge.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); });
    badge.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); followLink(el.link); });
    return badge;
}

// Links in texts on the canvas: Alt+click follows; a plain click never
// leaves the app. A guided show's (gluon:show/…) runs on a plain press,
// before the press selects the text (which redraws it).
const appLink = (e) => {
    const a = e.target.closest && e.target.closest('#slide-canvas a[href]');
    const target = a && (a.dataset.glTarget || a.getAttribute('href'));
    return a && /^gluon:/i.test(target) && !a.closest('[contenteditable="true"]') ? target : null;
};
document.addEventListener('pointerdown', (e) => {
    const target = e.button === 0 && appLink(e);
    if (!target) return;
    e.preventDefault(); // (no mousedown follows: nothing selects it)
    e.stopPropagation();
    followLink(target);
}, true);
document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('#slide-canvas a[href]');
    if (!a) return;
    e.preventDefault();
    if (appLink(e)) { e.stopPropagation(); return; }
    if (e.altKey) { e.stopPropagation(); followLink(a.dataset.glTarget || a.getAttribute('href')); }
}, true);
