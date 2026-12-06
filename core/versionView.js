// ============================================================
// core/versionView.js — An object as it is in the version shown
// (core/gl/versions.js chosen: the editor's choice, an export's), as a
// view: reading gives that version's values; writing its words (a
// text's or a button's, a label) in a version other than the default
// goes to that version's block (made if missing), a setting a block
// gives goes to that block, anything else to the object itself (shared
// by every version: moving a box moves it in all of them). Drawing goes
// through it (core/defaults.js forDrawing), the editor's panel too.
//
//   versionView(el, p)        the view (el itself when no version applies)
//   rawOf(view)               the object behind a view
//   versionKeyOwner(el, key, p)  the block giving key in the version shown, or null
//   isWordsKey(type, key)     what goes to the version shown when typed (its words)
// ============================================================

import { state } from './state.js';
import { elementLang, glSpecOf } from './gl/elements.js';
import { chosen, nonDefault, applyingBlocks, targetBlock, inVersion, pruneBlocks } from './gl/versions.js';

/** Settings that are words (translated with the text). */
export const WORDS_PARAMS = ['label', 'placeholder', 'xlabel', 'ylabel'];

/** Its type's body ({ body, parseBody }). */
export function bodySpec(type) {
    const lang = elementLang(type);
    const gl = lang ? glSpecOf(lang) : null;
    return { body: gl ? gl.body : null, parseBody: gl ? gl.parseBody : null };
}

/** Is `key` an object's words (its body when that is plain text, a label)? */
export function isWordsKey(type, key) {
    const spec = bodySpec(type);
    return (key === spec.body && !spec.parseBody && key === 'content') || WORDS_PARAMS.includes(key);
}

/** The deepest block giving `key` in the version shown, or null. */
export function versionKeyOwner(el, key, p = state) {
    const spec = bodySpec(el.type);
    const blocks = applyingBlocks(el, chosen(p));
    for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (key === spec.body ? b.body !== undefined : (b.params && key in b.params)) return b;
    }
    return null;
}

/** The object behind a view. */
export function rawOf(el) {
    return el && el.__versionRaw ? el.__versionRaw : el;
}

function setInBlock(block, key, value, spec) {
    if (key === spec.body) block.body = value;
    else (block.params = block.params || {})[key] = value;
}

/** The object as it is in the version shown (itself when nothing applies and nothing can). */
export function versionView(el, p = state) {
    if (!el || el.__versionRaw) return el;
    const nd = nonDefault(p);
    if (!nd.length && !(el.versions && el.versions.length)) return el;
    const choice = chosen(p);
    const spec = bodySpec(el.type);
    let resolved = inVersion(el, choice, spec);
    // the keys a block gives in this version (worked out again after a write)
    const keysGiven = () => {
        const keys = new Set();
        applyingBlocks(el, choice).forEach(b => {
            Object.keys(b.params || {}).forEach(k => keys.add(k));
            if (b.body !== undefined && spec.body) keys.add(spec.body);
        });
        return keys;
    };
    let givenKeys = keysGiven();
    const given = (key) => (givenKeys.has(key) ? versionKeyOwner(el, key, p) : null);
    return new Proxy(el, {
        get(t, key, receiver) {
            if (key === '__versionRaw') return t;
            if (typeof key !== 'string') return Reflect.get(t, key, receiver);
            if (key === '_hidden') return Boolean(t._hidden || resolved._versionHidden);
            if (key === '_versionHidden') return Boolean(resolved._versionHidden);
            // what a block gives (its settings, its words), else the object's own, live
            if (givenKeys.has(key)) return resolved[key];
            return Reflect.get(t, key, receiver);
        },
        set(t, key, value) {
            if (typeof key !== 'string') return Reflect.set(t, key, value);
            const owner = given(key);
            const block = owner || (nd.length && isWordsKey(t.type, key) ? targetBlock(t, p, true) : null);
            if (!block) return Reflect.set(t, key, value);
            setInBlock(block, key, value, spec);
            resolved = inVersion(t, choice, spec);
            givenKeys = keysGiven();
            return true;
        },
        deleteProperty(t, key) {
            const owner = typeof key === 'string' ? given(key) : null;
            if (!owner) return Reflect.deleteProperty(t, key);
            if (key === spec.body) delete owner.body; else delete owner.params[key];
            pruneBlocks(t);
            resolved = inVersion(t, choice, spec);
            givenKeys = keysGiven();
            return true;
        },
    });
}

// ---------- dragging what a version places ----------
// A drag moves the object itself (editor/editor.js); where a version
// gives its position or size, that is lifted onto the object while it
// moves, then put back into the version (the shared values untouched).
let lifted = [];

/** Before a drag: positions and sizes the version shown gives, onto the objects. */
export function liftVersionGeometry(els, p = state) {
    lifted = [];
    (els || []).forEach(el => {
        if (!el) return;
        ['x', 'y', 'width', 'height'].forEach(key => {
            const owner = versionKeyOwner(el, key, p);
            if (!owner || owner.params[key] === undefined) return;
            lifted.push({ el, key, owner, shared: el[key] });
            el[key] = owner.params[key];
            delete owner.params[key];
        });
    });
}

/** After it: those back into the version, the objects' own values as they were. */
export function settleVersionGeometry() {
    lifted.forEach(({ el, key, owner, shared }) => {
        owner.params[key] = el[key];
        el[key] = shared;
    });
    lifted = [];
}
