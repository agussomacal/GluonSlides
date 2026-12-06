// ============================================================
// ui/exportMenu.js — The HTML button (bottom left): a deck exports at
// once (one file, with what it links to); a page or a site asks: one
// file to share, or a folder of files to put online (export/index.js).
// A file with versions (core/gl/versions.js) asks which values the
// export holds: all ticked at first (the reader chooses at the top
// right); one value of a version ticked: the file is in it, no menu for
// it. The ticks are kept while the project is open. The PDF button asks
// too: one PDF per version ticked (exportPdfChoice).
// ============================================================

import { docCan } from '../core/gl/doctypes.js';
import { state } from '../core/state.js';
import { projectExportHtml, projectExportPdf } from '../export/index.js';
import { openMenu } from '../editor/inspector/contextMenu.js';
import { declaredVersions, chosen } from '../core/gl/versions.js';
import { escapeHtml } from '../core/render.js';
import { languageName } from '../core/languages.js';

export function exportHtmlChoice() {
    if (declaredVersions(state).length) return askHtmlVersions();
    if (!docCan(state.docType, 'folder')) return projectExportHtml();
    const btn = document.querySelector('[data-action="export-html"]');
    const r = btn ? btn.getBoundingClientRect() : { left: 20, top: window.innerHeight - 120 };
    // after this click is done (a click elsewhere closes the menu)
    setTimeout(() => openMenu({ x: r.left, y: r.top - 80 }, [
        { icon: '📄', label: 'One file (to share)', run: () => projectExportHtml() },
        { icon: '🗂', label: 'A folder of files (to put online)', run: () => projectExportHtml({ files: true }) },
    ]), 0);
}

/** The values ticked: those kept (`kept`: { name: [values] }), else `fallback(version)`. */
function ticked(kept, fallback) {
    return Object.fromEntries(declaredVersions(state).map(v => {
        const vals = kept && Array.isArray(kept[v.name]) ? v.values.filter(x => kept[v.name].includes(x)) : fallback(v);
        return [v.name, vals.length ? vals : fallback(v)];
    }));
}

const MODAL_ID = 'export-versions-modal';

/**
 * The dialog: a tick per value of each version, then buttons
 * ([{ id, label, primary, hint }]); onGo(buttonId, { name: [values] }).
 */
function askVersions({ title, intro, initial, buttons, onGo }) {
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
            modal.classList.remove('show');
            modal._onGo(go.dataset.exportGo, versions);
        });
    }
    modal._onGo = onGo;
    modal.innerHTML = `<div class="modal export-versions">
        <h2>${escapeHtml(title)}</h2>
        <p>${escapeHtml(intro)}</p>
        ${declaredVersions(state).map(v => `
            <div class="settings-section-title">${escapeHtml(v.label)}</div>
            <div class="export-version-values">${v.values.map((val, i) => `<label><input type="checkbox" data-export-value="${escapeHtml(v.name)}" value="${escapeHtml(val)}"${initial[v.name].includes(val) ? ' checked' : ''}> ${escapeHtml(v.name === 'lang' ? `${languageName(val)} (${val})` : val)}${i === 0 ? ' <span class="prop-hint">default</span>' : ''}</label>`).join('')}</div>`).join('')}
        <div class="modal-error"></div>
        <div class="modal-actions">
            <button class="btn btn-secondary" data-export-cancel>Cancel</button>
            ${buttons.map(b => `<button class="btn ${b.primary ? 'btn-primary' : 'btn-secondary'}" data-export-go="${b.id}"${b.hint ? ` title="${escapeHtml(b.hint)}"` : ''}>${escapeHtml(b.label)}</button>`).join('')}
        </div>
    </div>`;
    modal.classList.add('show');
}

/** HTML with versions: which values the file holds (all at first); a page or site: one file or a folder. */
function askHtmlVersions() {
    const folder = docCan(state.docType, 'folder');
    askVersions({
        title: 'Export HTML',
        intro: 'Which versions the file holds. With more than one, the reader chooses at the top right (in the language of their browser at first); with one, the file is in it.',
        initial: ticked(state._exportVersions, v => [...v.values]),
        buttons: [
            ...(folder ? [{ id: 'files', label: 'A folder of files', hint: 'To put online' }] : []),
            { id: 'one', label: folder ? 'One file' : 'Export', primary: true },
        ],
        onGo: (id, versions) => {
            state._exportVersions = versions;
            projectExportHtml({ files: id === 'files', versions });
        },
    });
}

/** The PDF button: with versions, which ones (one PDF each: talk.fr.pdf); the version shown ticked at first. */
export function exportPdfChoice() {
    if (!declaredVersions(state).length) return projectExportPdf();
    const shown = chosen(state);
    askVersions({
        title: 'Export PDF',
        intro: 'A PDF for each version ticked: talk.pdf in the default, talk.fr.pdf in French…',
        initial: ticked(state._pdfVersions, v => [shown[v.name]]),
        buttons: [{ id: 'pdf', label: 'Export', primary: true }],
        onGo: (id, versions) => {
            state._pdfVersions = versions;
            projectExportPdf({ versions });
        },
    });
}
