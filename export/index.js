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

export async function projectExportHtml() {
    try {
        const api = pyApi();
        if (!state.projectFolder) {
            alert('Please create or open a project folder first before exporting.');
            return;
        }
        if (state.docType === 'site') return exportSite(api);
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