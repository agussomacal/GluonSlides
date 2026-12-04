// ============================================================
// elements/figure/figure.lang.js — The figure element (a picture) in
// the language. No state, no DOM.
//
//   .element.figure x:100 y:100 width:800 height:600 filePath:figures/plot.png originalPath:/home/me/plot.png sync:yes
//
// filePath: the copy in the project's figures/ folder; originalPath: the
// file it came from, followed while sync is yes.
// ============================================================

import { registerElementLang, BOX, BOX_STYLE } from '../../core/gl/elements.js';

export const FigureLang = registerElementLang({
    type: 'figure',
    params: {
        ...BOX,
        filePath: { kind: 'file', label: 'File' },
        originalPath: { kind: 'file', label: 'Original file' },
        sync: { kind: 'yesno', label: 'Follow the original file' },
        ...BOX_STYLE,
    },
    body: null,
    serializeBody: () => null,
    parseBody: () => {}, // indented lines under a figure are ignored
    files: (el) => (el.filePath ? [el.filePath] : []),

    defaults: ({ scale, dark }) => ({
        x: 0, y: 0,
        width: Math.round(400 * scale),
        height: Math.round(300 * scale),
        originalPath: '',
        filePath: '',
        bg: dark ? '#1e293b' : '#f1f5f9',
        borderCol: dark ? '#475569' : '#cbd5e1',
        borderWidth: 2,
        borderStyle: 'dashed',
    }),
});
