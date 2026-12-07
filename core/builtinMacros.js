// ============================================================
// core/builtinMacros.js — Macros that come with the app: in every
// project's Macros menu, never written to the project's files.
//
//   powered-by    "Powered by", then the GluonSlides icon and its name,
//                 a link to the project's repository; the light or dark
//                 drawing chosen by the background behind it (tone)
//
// A project (or a library it imports) defining a macro of the same name
// uses its own. Their images are gluon:<name> (core/builtinAssets.js,
// made by packaging/make_builtin_assets.py): builtinImage gives them.
// ============================================================

import { parseGlLibrary } from './gl/glformat.js';
import { BUILTIN_ASSETS } from './builtinAssets.js';

export const BUILTIN_SOURCE = 'builtin';
export const REPOSITORY_URL = 'https://github.com/agussomacal/GluonSlides';

// The definitions, in the language (core/macros.js). Instances get `instance`'s parameters when placed.
const DEFINITIONS = [
    {
        instance: { link: REPOSITORY_URL },
        gl: `.define {powered-by} width:520 height:262
	.element.text name:label x:0 y:0 width:520 height:48 fontSize:30 fontColor:#8A93A3 textAlign:center verticalAlign:center bg:transparent borderWidth:0
		Powered by
		::lang:fr
			Propulsé par
		::lang:es
			Hecho con
	.element.figure name:icon x:0 y:62 width:200 height:200 filePath:gluon:icon fileDark:gluon:icon-dark bg:transparent borderWidth:0 borderStyle:none
	.element.figure name:name x:212 y:62 width:308 height:200 filePath:gluon:wordmark fileDark:gluon:wordmark-dark bg:transparent borderWidth:0 borderStyle:none
`,
    },
];

let parsed = null;

/** name -> { name, width, height, children, source: 'builtin', instance } */
function builtins() {
    if (parsed) return parsed;
    parsed = {};
    for (const d of DEFINITIONS) {
        const lib = parseGlLibrary(d.gl, BUILTIN_SOURCE);
        for (const m of lib.macros) parsed[m.name] = { ...m, source: BUILTIN_SOURCE, instance: { ...(d.instance || {}) } };
    }
    return parsed;
}

/** The built-in macro `name`, or null. */
export function builtinMacro(name) {
    return builtins()[name] || null;
}

export function builtinMacroNames() {
    return Object.keys(builtins());
}

/** A built-in image (gluon:<name>) as a data URI; '' for any other path. */
export function builtinImage(path) {
    const m = /^gluon:([\w-]+)$/.exec(String(path || ''));
    return (m && BUILTIN_ASSETS[m[1]]) || '';
}

export const isBuiltinImage = (path) => /^gluon:/.test(String(path || ''));
