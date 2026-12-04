// ============================================================
// export/index.js — Clean export module bridge.
// Automatically saves HTML directly inside the project folder.
// ============================================================

import { state, pyApi } from '../core/state.js';
import { getExportHtmlString } from './html.js';
import { exportProjectPdf } from './pdf.js';
import { fontExportWarning } from '../core/fonts.js';
import { missingCitationKeys } from '../core/citations.js';
import { loadProject, projectFromText } from '../core/project.js';
import { installFontFaces } from '../core/fonts.js';
import { buildSite } from './site.js';
import { buildBundle } from './bundle.js';
import { openMenu } from '../editor/inspector/contextMenu.js';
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
export async function bundleOpenProject(exportOptions = {}) {
    const api = pyApi();
    const here = state.projectPath ? resolveLinkPath('', state.projectPath) : null;
    try {
        return await buildBundle(state, {
            load: (path) => (path === here ? state : loadProject(path, api)),
            prepare: async (p) => installFontFaces(p),
            exportOptions,
        });
    } finally {
        installFontFaces(state); // the open project's fonts back
    }
}

/** One file to share: the open project with what it links to (a site: all its pages). */
async function exportOneFile(api) {
    const { html, files, warnings } = await bundleOpenProject();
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

/** A site (types/site/): each of its pages exported next to its .gl, with the menu; the home page opened. */
async function exportSite(api) {
    const read = async (file) => {
        const cut = file.lastIndexOf('/');
        const res = await api.load_text_file(file.slice(0, cut) || '/', file.slice(cut + 1)).catch(() => null);
        return res && res.success ? res.content : null;
    };
    const { files, warnings } = await buildSite(state, {
        load: (path) => loadProject(path, api),
        prepare: async (p) => installFontFaces(p),
        readFile: read,
        parse: (text, file) => projectFromText(text, { path: file }),
    });
    const failed = [];
    for (const f of files) {
        const cut = f.path.lastIndexOf('/');
        const res = await api.save_text_file(f.path.slice(0, cut) || '/', f.path.slice(cut + 1), f.html);
        if (!res || !res.success) failed.push(`${f.file}: ${res ? res.error : 'not saved'}`);
    }
    const notes = [...failed, ...warnings];
    alert(`${files.length - failed.length} page${files.length - failed.length === 1 ? '' : 's'} exported, each next to its .gl.${notes.length ? `\n\n${notes.join('\n')}` : ''}`);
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
 * links to (a site: its pages), to share. `{ files: true }`: a folder of
 * files to put online, each next to its .gl (a site: all its pages, with
 * the menu; a page or deck: its own file, linking to the others' .html).
 */
export async function projectExportHtml({ files = false } = {}) {
    try {
        const api = pyApi();
        if (!state.projectFolder) {
            alert('Please create or open a project folder first before exporting.');
            return;
        }
        if (state.docType === 'site') return files ? exportSite(api) : exportOneFile(api);
        if (!files) return exportOneFile(api);
        const htmlContent = await getExportHtmlString();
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

export async function projectExportPdf() {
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
/**
 * The HTML button: a deck exports at once (one file, with what it links
 * to); a page or a site asks: one file to share, or a folder of files to
 * put online.
 */
export function exportHtmlChoice() {
    if (!['page', 'site'].includes(state.docType)) return projectExportHtml();
    const btn = document.querySelector('[data-action="export-html"]');
    const r = btn ? btn.getBoundingClientRect() : { left: 20, top: window.innerHeight - 120 };
    setTimeout(() => openMenu({ x: r.left, y: r.top - 80 }, [
        { icon: '📄', label: 'One file (to share)', run: () => projectExportHtml() },
        { icon: '🗂', label: 'A folder of files (to put online)', run: () => projectExportHtml({ files: true }) },
    ]), 0);
}
