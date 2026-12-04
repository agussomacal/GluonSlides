// ============================================================
// elements/shape/shape.editor.js — Editing a shape: the toolbar's
// presets and the property panel (built from the schema in
// shape.lang.js; the box and its colours are the common panel's).
// ============================================================

import { fieldControl, fieldRow } from '../fields.js';
import { ShapeLang } from './shape.lang.js';

export const ShapeEditor = {
    label: 'Add Shape',
    icon: '⬛',
    className: 'element-shape',
    category: 'shapes',

    // Toolbar entries: each is a preset applied on top of defaults().
    // s: the slide's scale; dark: dark mode.
    variants: [
        { id: 'rect', label: 'Rectangle', icon: '⬛', preset: () => ({}) },
        { id: 'rounded', label: 'Rounded rectangle', icon: '▢', preset: (s) => ({ radius: Math.round(32 * s) }) },
        { id: 'ellipse', label: 'Ellipse', icon: '⬭', preset: () => ({ kind: 'ellipse' }) },
        {
            id: 'circle', label: 'Circle', icon: '⚪',
            preset: (s) => ({ kind: 'circle', lockAspect: 'yes', width: Math.round(300 * s), height: Math.round(300 * s) }),
        },
        {
            // A dot is a small, filled, borderless circle.
            id: 'dot', label: 'Dot', icon: '•',
            preset: (s, { dark } = {}) => ({
                kind: 'ellipse', lockAspect: 'yes',
                width: Math.round(24 * s), height: Math.round(24 * s),
                bg: dark ? '#f8fafc' : '#0f172a', borderWidth: 0,
            }),
        },
    ],

    properties(el) {
        const field = (name, opts) => fieldControl(ShapeLang, name, el, opts);
        if (el.kind === 'circle') {
            return `<div class="prop-divider"></div>${field('kind')}`
                + fieldRow(field('r'), field('cx'))
                + fieldRow(null, field('cy'));
        }
        return `<div class="prop-divider"></div>`
            + fieldRow(field('kind'), field('radius', { disabled: el.kind === 'ellipse' }))
            + field('lockAspect');
    },
};
