// ============================================================
// ui/exportMenu.js — The HTML button (bottom left): a deck exports at
// once (one file, with what it links to); a page or a site asks: one
// file to share, or a folder of files to put online (export/index.js).
// A file with versions (core/gl/versions.js) asks which values the
// export holds: all ticked at first (the reader chooses at the top
// right); one value of a version ticked: the file is in it, no menu for
// it. The ticks are kept while the project is open.
// ============================================================

import { state } from '../core/state.js';
import { projectExportHtml } from '../export/index.js';
import { openMenu } from '../editor/inspector/contextMenu.js';
import { declaredVersions } from '../core/gl/versions.js';
import { escapeHtml } from '../core/render.js';
import { languageName } from '../core/languages.js';

export function exportHtmlChoice() {
    if (declaredVersions(state).length) return askVersions();
    if (!['page', 'site'].includes(state.docType)) return projectExportHtml();
    const btn = document.querySelector('[data-action="export-html"]');
    const r = btn ? btn.getBoundingClientRect() : { left: 20, top: window.innerHeight - 120 };
    // after this click is done (a click elsewhere closes the menu)
    setTimeout(() => openMenu({ x: r.left, y: r.top - 80 }, [
        { icon: '📄', label: 'One file (to share)', run: () => projectExportHtml() },
        { icon: '🗂', label: 'A folder of files (to put online)', run: () => projectExportHtml({ files: true }) },
    ]), 0);
}

/** The values ticked (kept per project while it is open): { name: [values] }. */
function ticked() {
    const kept = state._exportVersions || {};
    return Object.fromEntries(declaredVersions(state).map(v => {
        const vals = Array.isArray(kept[v.name]) ? v.values.filter(x => kept[v.name].includes(x)) : [...v.values];
        return [v.name, vals.length ? vals : [...v.values]];
    }));
}

const MODAL_ID = 'export-versions-modal';

/** The dialog: a tick per value, then (a page) one file or a folder of files. */
function askVersions() {
    let modal = document.getElementById(MODAL_ID);
    if (!modal) {
        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'modal-backdrop';
        document.body.appendChild(modal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.closest('[data-export-cancel]')) { modal.classList.remove('show'); return; }
            const go = e.target.closest('[data-export-go]');
            if (!go) return;
            const versions = {};
            declaredVersions(state).forEach(v => {
                versions[v.name] = [...modal.querySelectorAll(`[data-export-value="${CSS.escape(v.name)}"]:checked`)].map(i => i.value);
            });
            const empty = declaredVersions(state).find(v => !versions[v.name].length);
            if (empty) { modal.querySelector('.modal-error').textContent = `Tick at least one ${empty.label}.`; return; }
            state._exportVersions = versions;
            modal.classList.remove('show');
            projectExportHtml({ files: go.dataset.exportGo === 'files', versions });
        });
    }
    const t = ticked();
    const folder = ['page', 'site'].includes(state.docType);
    modal.innerHTML = `<div class="modal export-versions">
        <h2>Export HTML</h2>
        <p>Which versions the file holds. With more than one, the reader chooses at the top right (in the language of their browser at first); with one, the file is in it.</p>
        ${declaredVersions(state).map(v => `
            <div class="settings-section-title">${escapeHtml(v.label)}</div>
            <div class="export-version-values">${v.values.map((val, i) => `<label><input type="checkbox" data-export-value="${escapeHtml(v.name)}" value="${escapeHtml(val)}"${t[v.name].includes(val) ? ' checked' : ''}> ${escapeHtml(v.name === 'lang' ? `${languageName(val)} (${val})` : val)}${i === 0 ? ' <span class="prop-hint">default</span>' : ''}</label>`).join('')}</div>`).join('')}
        <div class="modal-error"></div>
        <div class="modal-actions">
            <button class="btn btn-secondary" data-export-cancel>Cancel</button>
            ${folder ? '<button class="btn btn-secondary" data-export-go="files" title="To put online">A folder of files</button>' : ''}
            <button class="btn btn-primary" data-export-go="one">${folder ? 'One file' : 'Export'}</button>
        </div>
    </div>`;
    modal.classList.add('show');
}
