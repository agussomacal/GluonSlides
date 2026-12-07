// ============================================================
// core/backdrop.js — Is an object on a light or a dark background?
// For pictures drawn in two versions (a figure's fileDark, the
// built-in Powered by macro): the one that stands out is shown.
//
//   tone:auto (default)  what lies behind the object's centre decides:
//                        the topmost object under it, on its slide or
//                        its master, with an opaque fill (a shape, a text
//                        box with a background…); else the page (white,
//                        or dark in night mode)
//   tone:light | dark    said, not guessed (a photograph behind it)
//
// Which slide: the one being drawn (core/fields.js, as for \slidenumber).
// ============================================================

import { resolveColor } from './colors.js';
import { withDefaults } from './defaults.js';
import { masterFor } from './masters.js';
import { currentSlideSource } from './fields.js';
import { state } from './state.js';

const PAGE = { light: '#ffffff', dark: '#1e293b' }; // the slide's own colour (types/slides/export.js slideOpen)

/** [r, g, b, a] (0–255, a 0–1) of a CSS colour as resolveColor writes it; null when unknown. */
export function cssRgba(css) {
    const s = String(css || '').trim().toLowerCase();
    if (!s || s === 'transparent' || s === 'none') return [0, 0, 0, 0];
    let m = /^#([0-9a-f]{3,8})$/.exec(s);
    if (m) {
        let h = m[1];
        if (h.length === 3 || h.length === 4) h = h.split('').map(c => c + c).join('');
        if (h.length !== 6 && h.length !== 8) return null;
        const n = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
        return [...n, h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
    }
    m = /^rgba?\(([^)]+)\)$/.exec(s);
    if (m) {
        const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        return v.length >= 3 && v.slice(0, 3).every(Number.isFinite) ? [v[0], v[1], v[2], Number.isFinite(v[3]) ? v[3] : 1] : null;
    }
    if (s === 'white') return [255, 255, 255, 1];
    if (s === 'black') return [0, 0, 0, 1];
    return null;
}

/** 'dark' when white stands out more than black on rgb (WCAG contrast), else 'light'. */
export function toneOfRgb([r, g, b]) {
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return (1.05) / (L + 0.05) > (L + 0.05) / 0.05 ? 'dark' : 'light';
}

const inside = (el, x, y) => !el._hidden && Number(el.x) <= x && x <= Number(el.x) + Number(el.width)
    && Number(el.y) <= y && y <= Number(el.y) + Number(el.height);

/** The opaque fill of an object ([r,g,b]) as drawn (its style, theme colours), or null. */
function opaqueFill(el, p) {
    if (el.type === 'figure' || el.type === 'macro' || el.type === 'path') return null; // pictures, instances, lines: unknown
    const full = withDefaults(el, { resolveColors: false }, p);
    if (Number(full.opacity ?? 1) < 0.5) return null;
    const rgba = cssRgba(resolveColor(full.bg, p));
    return rgba && rgba[3] >= 0.5 ? rgba : null;
}

/**
 * 'light' or 'dark': the background behind `el` (an object on the slide
 * being drawn: its box in slide units, its id to know what lies under it).
 */
export function backdropTone(el, p = state) {
    if (!el) return 'light';
    if (el.tone === 'light' || el.tone === 'dark') return el.tone;
    if (el._tone === 'light' || el._tone === 'dark') return el._tone; // given by the macro it is in
    const pageTone = p.isDarkMode ? 'dark' : 'light';
    const slide = (p.slides || [])[currentSlideSource(p)];
    if (!slide) return pageTone;
    const master = masterFor(slide, p);
    const masterEls = (master && master.elements) || [];
    const slideEls = slide.elements || [];
    // what is drawn before it: on the master, the objects before it; on the slide, the master's and the slide's before it
    let below;
    const inMaster = masterEls.findIndex(e => e.id === el.id);
    const inSlide = slideEls.findIndex(e => e.id === el.id);
    if (inMaster >= 0) below = masterEls.slice(0, inMaster);
    else below = [...masterEls, ...(inSlide >= 0 ? slideEls.slice(0, inSlide) : slideEls)];
    const cx = Number(el.x) + Number(el.width) / 2;
    const cy = Number(el.y) + Number(el.height) / 2;
    for (let i = below.length - 1; i >= 0; i--) {
        if (!inside(below[i], cx, cy)) continue;
        const rgba = opaqueFill(below[i], p);
        if (rgba) return toneOfRgb(rgba);
    }
    return toneOfRgb(cssRgba(PAGE[pageTone]));
}
