// ============================================================
// types/site/editor/index.js — The site type's editor parts
// (editor/docEditor.js). A site draws nothing: the workspace shows its
// pages in order (home, then the entries by section), each opening in a
// tab; the sidebar lists them too, with "Add a page…" (a .gl chosen
// from disk) and × to take one out of the site (the file stays). The
// order and sections are edited in the source view (.home, .section,
// .entry). HTML (bottom left) exports the whole site (export/site.js).
// ============================================================

import { state, pyApi } from '../../../core/state.js';
import { escapeHtml } from '../../../core/render.js';
import { resolveLinkPath } from '../../../core/links.js';
import { siteFiles, siteRelative } from '../../../core/site.js';
import { markDirty, flashSaveIndicator } from '../../../editor-core/saving.js';
import { registerDocEditor } from '../../../editor/docEditor.js';
import { renderEditor } from '../../../editor/editor.js';

const site = () => state.site || (state.site = { home: null, entries: [] });

/** Opens one of the site's files (a tab). */
async function openEntry(file) {
    if (!state.projectFolder) return;
    const { openProjectByPath } = await import('../../../ui/project.js');
    await openProjectByPath(resolveLinkPath(state.projectFolder, file));
}

/** "Add a page…": a .gl chosen from disk joins the site (the first one: its home). */
async function addEntry() {
    const api = pyApi();
    if (!api || !state.projectFolder) { flashSaveIndicator('Save the site first'); return; }
    const res = await api.load_project();
    if (!res || !res.success || !res.path) return;
    const file = siteRelative(state.projectFolder, String(res.path).replace(/\\/g, '/'));
    const s = site();
    if (file === s.home || s.entries.some(e => e.file === file)) { flashSaveIndicator(`${file} is in the site already`); return; }
    if (!s.home && !s.entries.length) s.home = file;
    else s.entries.push({ file, ...(s.entries.length && s.entries[s.entries.length - 1].section ? { section: s.entries[s.entries.length - 1].section } : {}) });
    markDirty();
    renderEditor();
}

/** Takes a file out of the site (the file itself stays). */
function removeEntry(file) {
    const s = site();
    if (s.home === file) s.home = null;
    s.entries = s.entries.filter(e => e.file !== file);
    markDirty();
    renderEditor();
}

/** The site's files as rows (sidebar) or cards (workspace). */
function listMarkup(kind) {
    const files = siteFiles(site());
    let section;
    let html = '';
    files.forEach((e, i) => {
        if (!e.home && e.section !== section) {
            section = e.section;
            if (section) html += `<div class="site-section">${escapeHtml(section)}</div>`;
        }
        const label = e.title ? `${escapeHtml(e.title)} <span class="site-file">${escapeHtml(e.file)}</span>` : escapeHtml(e.file);
        html += `<div class="site-${kind}${e.home ? ' home' : ''}">
            <button type="button" class="site-open" data-open="${escapeHtml(e.file)}" title="Open ${escapeHtml(e.file)} (a tab)">${e.home ? '⌂ ' : `${i}. `}${label}</button>
            <button type="button" class="site-remove" data-remove="${escapeHtml(e.file)}" title="Take it out of the site (the file stays)">×</button>
        </div>`;
    });
    return html || '<p class="prop-hint">No pages yet: <strong>Add a page…</strong> (the first is the home page).</p>';
}

function wire(root) {
    root.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openEntry(b.dataset.open)));
    root.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => removeEntry(b.dataset.remove)));
    root.querySelectorAll('[data-add-entry]').forEach(b => b.addEventListener('click', addEntry));
}

function renderSidebar(list) {
    const heading = document.querySelector('.sidebar-header h3');
    if (heading) heading.textContent = 'Site';
    list.innerHTML = `<div class="site-list">${listMarkup('row')}
        <button type="button" class="sidebar-btn site-add" data-add-entry>＋ Add a page…</button></div>`;
    wire(list);
}

/** The workspace: the site's pages, in order. */
function beforeCanvas() {
    const ws = document.getElementById('workspace-area');
    if (!ws) return;
    let view = ws.querySelector('.site-overview');
    if (!view) {
        view = document.createElement('div');
        view.className = 'site-overview';
        ws.appendChild(view);
    }
    view.innerHTML = `<h2>${escapeHtml(state.projectName || 'Site')}</h2>
        <p class="prop-hint">A site ties pages (and talks) together: each stays a file of its own. <strong>HTML</strong> (bottom left) exports them all, each next to its .gl, with the site's menu and previous / next. The order and sections: in the source view (<code>.home</code>, <code>.section</code>, <code>.entry</code>).</p>
        <div class="site-cards">${listMarkup('card')}</div>
        <button type="button" class="btn btn-secondary site-add" data-add-entry>＋ Add a page…</button>`;
    wire(view);
}

function panelPage() {
    const n = siteFiles(site()).length;
    return `<div class="prop-divider"></div>
        <p class="prop-hint">This site lists ${n} file${n === 1 ? '' : 's'}. Open one to edit it; each can still be exported alone (without the menu).</p>`;
}

registerDocEditor('site', {
    renderSidebar,
    beforeCanvas,
    fitCanvas: () => true, // no canvas
    panelPage,
});
