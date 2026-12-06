// ============================================================
// export/doctypes.js — How each document type is exported. export/
// builds what every type shares (export/html.js: math, fonts, styles,
// the versions' menu, the live script) and asks the type for the rest;
// types/<name>/export.js register here (types/exports.js loads them).
//
// EXPORT CONTRACT — registerDocExport(name, {
//   html(p, shared, opts)   the file's HTML (a string). shared: what
//                           export/html.js made for every type ({ styles,
//                           katexCss, textStyles, fontCss, versionsCss,
//                           values, list, menu, langKey, liveScript(needed,
//                           mpl), fetchText(url, what) }); opts: the export's
//                           options (getExportHtmlString's)
//   deck                    shown full screen in a one-file export, with
//                           ← Back when reached by a link (slides)
//   menuTitle(p)            its title in a site's menu (default: the project's name)
//   menuTitles(p)           that title in each language: { fr: … }
//   files(p)                a type made of other files (a site): the files
//                           it lists, in order, [{ file }] (export/bundle.js
//                           holds them), and nav(p, file, titleOf, titlesOf)
//                           the menu each one shows
//   folder(p, ctx)          its export as a folder of files (a site: all
//                           its pages, links rewritten): { folder, files, warnings }
// })
// ============================================================

import { DEFAULT_DOC_TYPE } from '../core/gl/doctypes.js';

const EXPORTS = new Map();

export function registerDocExport(name, parts) {
    if (EXPORTS.has(name)) throw new Error(`The export of '${name}' is registered twice`);
    EXPORTS.set(name, parts);
}

/** How type `name` is exported (unknown: as the default type). */
export function docExport(name) {
    return EXPORTS.get(name || DEFAULT_DOC_TYPE) || EXPORTS.get(DEFAULT_DOC_TYPE) || {};
}

/** A project's title in a site's menu (its type's menuTitle, else its name). */
export function menuTitle(p) {
    const t = docExport(p.docType);
    return (t.menuTitle && t.menuTitle(p)) || p.projectName || null;
}

/** That title in each language ({ fr: … }; none: {}). */
export function menuTitles(p) {
    const t = docExport(p.docType);
    return (t.menuTitles && t.menuTitles(p)) || {};
}
