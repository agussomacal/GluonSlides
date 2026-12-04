// ============================================================
// core/registry.js — Element plugin registry.
// Validates every module against the element contract at
// registration time so a broken element fails at startup.
//
// ELEMENT CONTRACT — each element module exports:
//   type         : unique string key ('text', 'shape', ...)
//   label        : toolbar label
//   icon         : emoji/icon for the toolbar button
//   className    : base CSS class for the element wrapper
//   defaults(ctx)-> object with type-specific default properties
//   renderDom(domEl, el, ctx) : paint the element (ctx.context =
//                   'canvas' | 'thumb'; wire events only for canvas)
//   exportInner(el) : return inner HTML string for exports
//   properties(el, elIndex) : type-specific properties-panel HTML
//   category     : optional toolbar group ('text' | 'shapes' | 'lines' |
//                  'media' | any new id). Categories with several
//                  entries become a dropdown (editor/toolbar.js).
//   variants     : optional [{ id, label, icon, preset }] — toolbar
//                  entries for this type; preset(scale, { dark }) returns props
//                  merged over defaults() (scale = slideWidth / 1920).
//   exportStyle(el): optional extra CSS for the exported wrapper box
//   typeLabel(el): optional name for the properties panel's Object Type
//   boxResize    : optional; false disables resizing by box edges
//   boxStyle     : optional; false hides the background/border fields
//   handles(el)  : optional [{ id, kind, x, y }] drawn when selected
//                  (box-local units); dragHandle(el, id, px, py, opts)
//                  moves one (parent units); removePoint(el, i) optional
//   variants[].create : 'drag' | 'points' | 'freehand' | 'box' — drawn
//                  with editor/tools.js; then fromPoints(points, variantId)
//                  gives props. For 'box', boxGuides(w, h) -> {rows, cols}
//                  optionally draws a grid in the preview.
//   variants[].pick : optional async () -> props | null — asks first (a
//                  file, a dialog); null cancels the add
//   toolbar      : optional; false hides the toolbar "add" button
//   actions      : optional { name: fn(elIndex, arg, el) }. A button in
//                  properties() HTML with data-element-action="name"
//                  (and optional data-arg="...") runs it on click.
//
// properties() HTML uses no inline handlers: a control with
// data-prop="fontSize" updates that property of the selection
// (selects on change, other inputs while typing).
//
// .gl SERIALIZATION — each element's own `gl` block lists the
// properties written to the file (props, numericProps, body);
// core/gl/glformat.js reads it. An unknown type in a file is kept
// with its parameters as they are (see docs/gluon-format.md).
// ============================================================

import { glSpecOf } from './gl/elements.js';
import { setRegisteredElementSpec } from './gl/glformat.js';

const definitions = new Map();

// What a language's defaults({ scale, dark }) are given (set by core/state.js).
let langContext = () => ({ scale: 1, dark: false, usedVars: () => new Set() });

const REQUIRED = ['type', 'label', 'icon', 'defaults', 'renderDom', 'exportInner', 'properties'];

export const ElementRegistry = {
    register(def) {
        // An element in three parts (docs/developer.md): its language
        // (elements/<type>/<type>.lang.js: core/gl/elements.js) gives the type,
        // the .gl block, the defaults and the model's rules.
        if (def.lang) {
            const lang = def.lang;
            def.type = lang.type;
            def.gl = glSpecOf(lang);
            if (!def.defaults) def.defaults = () => ({ type: lang.type, ...lang.defaults(langContext()) });
            if (!def.syncGeometry && lang.syncGeometry) def.syncGeometry = lang.syncGeometry;
            if (!def.propChanged && lang.propChanged) def.propChanged = lang.propChanged;
        }
        for (const key of REQUIRED) {
            if (typeof def[key] === 'undefined') {
                throw new Error(`Element '${def.type || '?'}' missing required contract member: ${key}`);
            }
        }
        if (definitions.has(def.type)) {
            throw new Error(`Duplicate element type registered: '${def.type}'`);
        }
        definitions.set(def.type, def);
    },

    /** Where languages' defaults get the slide scale and dark mode from. */
    setLangContext(fn) {
        langContext = fn;
    },

    get(type) {
        return definitions.get(type) || null;
    },

    types() {
        return [...definitions.values()];
    },

    /** Runs an element action (from a data-element-action button). */
    callAction(type, action, elIndex, payload, el) {
        const def = definitions.get(type);
        if (def && def.actions && typeof def.actions[action] === 'function') {
            return def.actions[action](elIndex, payload, el);
        }
        console.warn(`Unknown element action: ${type}.${action}`);
    },
};

// The .gl blocks of element types still without a language, for the format (core/gl/glformat.js).
setRegisteredElementSpec(type => definitions.get(type) || null);
