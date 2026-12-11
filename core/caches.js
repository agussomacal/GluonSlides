// ============================================================
// core/caches.js — The editor's drawing caches, on (the default) or off:
// thumbnails kept between renders (types/slides/editor/thumbCache.js),
// plot results computed once (core/liveEngine.js), typeset texts and
// pictures by a short address (core/render.js). Off, everything is drawn
// again each time, as before they existed: slow on a large talk, but a
// display that is wrong only with them on points at a cache keyed on too
// little. Switched in the search box (Ctrl+K: "Draw without caches"),
// remembered on this computer.
// ============================================================

import { keepResults } from './liveEngine.js';

const KEY = 'gluon.noCaches';
let on = true;
try { on = !(globalThis.localStorage && localStorage.getItem(KEY) === '1'); } catch (e) { /* no storage: on */ }
keepResults(on);

export function cachesOn() {
    return on;
}

/** Turns the caches on or off (remembered); the editor should draw again. */
export function setCachesOn(value) {
    on = Boolean(value);
    keepResults(on);
    try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, '1'); } catch (e) { /* not remembered */ }
}
