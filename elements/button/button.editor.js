// ============================================================
// elements/button/button.editor.js — Editing a button: the toolbar entry
// and its panel (from button.lang.js; the colours are the common
// panel's, what it does is the panel's Link to).
// ============================================================

import { fieldControl, fieldRow } from '../fields.js';
import { ButtonLang } from './button.lang.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export const ButtonEditor = {
    label: 'Add Button',
    icon: '🔘',
    category: 'interactive',
    typeLabel: () => 'Button',

    properties(el) {
        const field = (name, opts) => fieldControl(ButtonLang, name, el, opts);
        return `<div class="prop-divider"></div>
            <div class="prop-group"><label>Label</label><input type="text" class="prop-control" spellcheck="false" value="${esc(el.content)}" data-prop="content"></div>
            ${fieldRow(field('shape'), field('fontSize', { label: 'Text size' }))}
            <p class="prop-hint">What a click does: <strong>Link to</strong> (another page or talk, a named object, an address). Exported, it can also be reached with Tab and pressed with Enter.</p>`;
    },
};
