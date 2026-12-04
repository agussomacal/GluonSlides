// ============================================================
// elements/fields.js — Property panel controls built from an element
// language's parameter schema (core/gl/elements.js), so an element's
// panel follows its .lang.js: labels, choices and limits are written
// once. Each control is a .prop-control with data-prop="<name>": the
// editor already reads and writes those (editor/editor.js).
//
// Colours are left to the editor's own colour fields (the colour picker
// and its formulas), as the common Background / Border controls are.
// ============================================================

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * The control of parameter `name` of `lang` for element `el`.
 * opts: { label, disabled, only } (only: for a choice, the values offered).
 */
export function fieldControl(lang, name, el, opts = {}) {
    const f = lang.params[name];
    if (!f) throw new Error(`Element '${lang.type}' has no parameter ${name}`);
    const label = opts.label ?? f.label ?? name;
    const dis = opts.disabled ? ' disabled' : '';
    const value = el[name] ?? f.default;
    switch (f.kind) {
        case 'number': {
            const lim = (f.min !== undefined ? ` min="${f.min}"` : '') + (f.max !== undefined ? ` max="${f.max}"` : '');
            return `<div class="prop-group"><label>${esc(label)}</label><input type="number" class="prop-control" step="${f.step ?? 'any'}"${lim} value="${Number(value) || 0}" data-prop="${name}"${dis}></div>`;
        }
        case 'choice': {
            const values = opts.only || f.values;
            const options = values.map(v => {
                const text = f.labels ? f.labels[f.values.indexOf(v)] : v;
                return `<option value="${esc(v)}"${String(value) === String(v) ? ' selected' : ''}>${esc(text)}</option>`;
            }).join('');
            return `<div class="prop-group"><label>${esc(label)}</label><select class="prop-control" data-prop="${name}"${dis}>${options}</select></div>`;
        }
        case 'yesno':
            return `<label class="prop-check"><input type="checkbox" data-prop="${name}"${value === 'yes' ? ' checked' : ''}${dis}> ${esc(label)}</label>`;
        case 'text':
        case 'file':
            return `<div class="prop-group"><label>${esc(label)}</label><input type="text" class="prop-control" value="${esc(value)}" data-prop="${name}"${dis}></div>`;
        default:
            throw new Error(`fieldControl: ${f.kind} fields (${name}) are drawn by the editor`);
    }
}

/** Controls side by side; null leaves an empty cell. */
export function fieldRow(...cells) {
    return `<div class="prop-row">${cells.map(c => c ?? '<div class="prop-group"></div>').join('')}</div>`;
}
