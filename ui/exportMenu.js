// ============================================================
// ui/exportMenu.js — The HTML button (bottom left): a deck exports at
// once (one file, with what it links to); a page or a site asks: one
// file to share, or a folder of files to put online (export/index.js).
// ============================================================

import { state } from '../core/state.js';
import { projectExportHtml } from '../export/index.js';
import { openMenu } from '../editor/inspector/contextMenu.js';

export function exportHtmlChoice() {
    if (!['page', 'site'].includes(state.docType)) return projectExportHtml();
    const btn = document.querySelector('[data-action="export-html"]');
    const r = btn ? btn.getBoundingClientRect() : { left: 20, top: window.innerHeight - 120 };
    // after this click is done (a click elsewhere closes the menu)
    setTimeout(() => openMenu({ x: r.left, y: r.top - 80 }, [
        { icon: '📄', label: 'One file (to share)', run: () => projectExportHtml() },
        { icon: '🗂', label: 'A folder of files (to put online)', run: () => projectExportHtml({ files: true }) },
    ]), 0);
}
