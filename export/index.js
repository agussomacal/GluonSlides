// ============================================================
// export/index.js — Clean export module bridge.
// Automatically saves HTML directly inside the project folder.
// ============================================================

import { state, pyApi } from '../core/state.js';
import { getExportHtmlString } from './html.js';
import { exportProjectPdf, pdfFileName } from './pdf.js';
import { exportedValues, combos } from './versions.js';
import { declaredVersions } from '../core/gl/versions.js';
import { fontExportWarning } from '../core/fonts.js';
import { missingCitationKeys } from '../core/citations.js';
import { loadProject, projectFromText } from '../core/project.js';
import { installFontFaces } from '../core/fonts.js';
import { docExport } from './doctypes.js';
import { buildBundle } from './bundle.js';
import { resolveLinkPath } from '../core/links.js';

/**
 * The exported file's name: the .gl file's (method.gl -> method.html), so
 * that links between files (method.gl#results) find it; the project's
 * name for a project not saved yet.
 */
export function exportFileName(p = state) {
    const file = String(p.projectPath || '').split(/[/\\]/).pop();
    if (/\.gl$/i.test(file)) return file.replace(/\.gl$/i, '.html');
    return `${(p.projectName || 'presentation').replace(/[\s\\/:*?"<>|]+/g, '_')}.html`;
}

/**
 * The open project and every file it links to (a site: its pages) as one
 * HTML file (export/bundle.js): { html, files, warnings }. The open
 * project as it is now (saved or not), the others from their .gl.
 */
export async function bundleOpenProject(exportOptions = {}, { start = null } = {}) {
    const api = pyApi();
    const here = state.projectPath ? resolveLinkPath('', state.projectPath) : null;
    try {
        return await buildBundle(state, {
            load: (path) => (path === here ? state : loadProject(path, api)),
            prepare: async (p) => installFontFaces(p),
            exportOptions,
            start,
        });
    } finally {
        installFontFaces(state); // the open project's fonts back
    }
}

/** One file to share: the open project with what it links to (a site: all its pages). */
async function exportOneFile(api, exportOptions = {}) {
    const { html, files, warnings } = await bundleOpenProject(exportOptions);
    if (!html) { alert(`Nothing to export.${warnings.length ? `\n\n${warnings.join('\n')}` : ''}`); return; }
    const res = await api.save_text_file(state.projectFolder, exportFileName(), html);
    if (!res || !res.success) { alert(`HTML export failed: ${res ? res.error : 'not saved'}`); return; }
    if (files.length <= 1 && !warnings.length) warnAboutFonts(); // as for a file alone
    else {
        const notes = [...warnings];
        const fonts = fontExportWarning();
        if (fonts) notes.push(`Fonts in this export:\n${fonts}`);
        const missing = missingCitationKeys();
        if (missing.length) notes.push(`Citations not found in bibliography.bib (shown as [? key]):\n${missing.join(', ')}`);
        alert(`${exportFileName()}: ${files.length} file${files.length === 1 ? '' : 's'} in one (${files.map(f => f.file).join(', ')}).${notes.length ? `\n\n${notes.join('\n')}` : ''}`);
    }
    api.open_file_with_system(res.path);
}

/** A type exported as a folder of files (a site: its pages, with the menu, next to its file: types/site/export.js); the first opened. */
async function exportFolder(api, exportOptions = {}) {
    const read = async (file) => {
        const cut = file.lastIndexOf('/');
        const res = await api.load_text_file(file.slice(0, cut) || '/', file.slice(cut + 1)).catch(() => null);
        return res && res.success ? res.content : null;
    };
    const { folder, files, warnings } = await docExport(state.docType).folder(state, {
        load: (path) => loadProject(path, api),
        prepare: async (p) => installFontFaces(p),
        readFile: read,
        parse: (text, file) => projectFromText(text, { path: file }),
        exportOptions,
    });
    const failed = [];
    for (const f of files) {
        const cut = f.path.lastIndexOf('/');
        const res = await api.save_text_file(f.path.slice(0, cut) || '/', f.path.slice(cut + 1), f.html);
        if (!res || !res.success) failed.push(`${f.file}: ${res ? res.error : 'not saved'}`);
    }
    const notes = [...failed, ...warnings];
    const done = files.length - failed.length;
    alert(`${done} page${done === 1 ? '' : 's'} exported to the folder ${folder.split('/').pop()} (next to the ${state.docType}'s file): ${files.map(f => f.file).join(', ')}.${notes.length ? `\n\n${notes.join('\n')}` : ''}`);
    if (files[0] && !failed.length) api.open_file_with_system(files[0].path);
}

/**
 * Tells the user about fonts that were left out / may not be shareable,
 * and citations whose keys are not in the bibliography.
 */
function warnAboutFonts() {
    const parts = [];
    const fonts = fontExportWarning();
    if (fonts) parts.push(`Fonts in this export:\n\n${fonts}`);
    const missing = missingCitationKeys();
    if (missing.length) parts.push(`Citations not found in bibliography.bib (shown as [? key]):\n${missing.join(', ')}`);
    if (parts.length) alert(parts.join('\n\n'));
}

/**
 * File > Export HTML. One file by default: the project with every file it
 * links to (a site: its pages), to share. `{ files: true }`: a site: a
 * folder with all its pages, with the menu, to put online; a page or deck:
 * its own file, linking to the others' .html. `versions`: the versions'
 * values to include ({ name: [values] }, export/versions.js; all by default).
 */
export async function projectExportHtml({ files = false, versions = null } = {}) {
    const options = versions ? { versions } : {};
    try {
        const api = pyApi();
        if (!state.projectFolder) {
            alert('Please create or open a project folder first before exporting.');
            return;
        }
        // a type made of other files (a site): one file holding them, or a folder of them
        if (docExport(state.docType).folder) return files ? exportFolder(api, options) : exportOneFile(api, options);
        if (!files) return exportOneFile(api, options);
        const htmlContent = await getExportHtmlString(options);
        const res = await api.save_text_file(state.projectFolder, exportFileName(), htmlContent);
        if (res.success) {
            warnAboutFonts();
            api.open_file_with_system(res.path);
        } else {
            alert(`HTML export failed: ${res.error}`);
        }
    } catch (e) {
        alert(`HTML export failed: ${e.message}`);
    }
}

/**
 * File > Export PDF. `versions` ({ name: [values] }, ui/exportMenu.js):
 * one PDF per combination, named after it (talk.pdf for the defaults,
 * talk.fr.pdf); without: the version shown.
 */
export async function projectExportPdf({ versions = null } = {}) {
    if (versions) return exportPdfPerVersion(versions);
    const res = await exportProjectPdf();
    if (!res.ok) {
        alert(`PDF export failed: ${res.error}`);
        return;
    }
    warnAboutFonts();
    const api = pyApi();
    if (api && res.pdfPath) {
        api.open_file_with_system(res.pdfPath);
    }
}

/** One PDF per combination of the values ticked (the editor shown in each while it prints). */
async function exportPdfPerVersion(versions) {
    const list = combos(exportedValues(state, versions));
    const defaults = Object.fromEntries(declaredVersions(state).map(v => [v.name, v.values[0]]));
    const saved = state._versionChoice;
    const made = [];
    const failed = [];
    try {
        for (const combo of list) {
            state._versionChoice = combo;
            const suffix = Object.entries(combo).filter(([k, v]) => defaults[k] !== v).map(([, v]) => v).join('.');
            const res = await exportProjectPdf({ fileName: pdfFileName(suffix) });
            if (res.ok) made.push(res.pdfPath); else failed.push(res.error);
        }
    } finally {
        state._versionChoice = saved;
    }
    if (failed.length) alert(`PDF export failed: ${failed.join('\n')}`);
    if (!made.length) return;
    warnAboutFonts();
    const api = pyApi();
    if (made.length > 1) alert(`${made.length} PDFs made: ${made.map(f => f.split('/').pop()).join(', ')}`);
    if (api && made[0]) api.open_file_with_system(made[0]);
}
