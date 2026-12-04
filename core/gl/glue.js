// ============================================================
// core/gl/glue.js — Glue and layouts in the .gl format: reading and
// writing .layout blocks (.glue lines), finding a glue, and whether an
// object hanging from one has its size written (docs/layouts.md). Only
// the language: arranging the objects is core/layouts.js's. No state,
// no DOM.
// ============================================================

export const GLUE_DEFAULTS = { dir: 'down', align: 'center', pack: 'start', gap: 24, fit: 'fill', wrap: 'no' };

/** Does glue `g` size what hangs from it (constrained: the default; fit:none keeps their own size)? */
export const sizesMembers = (g) => Boolean(g) && g.fit !== 'none';


const GLUE_KEYS = ['x', 'y', 'width', 'height', 'dir', 'align', 'pack', 'gap', 'fit', 'wrap', 'accepts', 'on'];

/** [{ name, label, title, params, glues, source }] from .layout blocks (each glue on its own .glue line). */
export function parseLayouts(text, source, parseLine) {
    const out = [];
    let cur = null;
    String(text || '').split('\n').forEach(raw => {
        const line = raw.replace(/\s+$/, '');
        if (!line.trim() || line.trim().startsWith('#')) return;
        const m = /^\s*\.(layout|glue)\b(.*)$/.exec(line);
        if (!m) return;
        const { braceArg, params } = parseLine(m[2]);
        if (m[1] === 'layout') {
            const { label, title, ...rest } = params;
            cur = { name: braceArg, label: label || braceArg, params: numbersOf(rest), glues: [], source };
            if (title === 'own') cur.title = 'own';
            out.push(cur);
        } else if (cur) {
            cur.glues.push(glueSpec(braceArg, params));
        }
    });
    return out;
}

function numbersOf(params) {
    return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Number.isFinite(Number(v)) && v !== '' ? Number(v) : v]));
}

function glueSpec(name, params) {
    const num = (v, d) => (v === undefined || v === '' ? d : Number.isFinite(Number(v)) ? Number(v) : String(v));
    const spec = { name, x: num(params.x, 0), y: num(params.y, 0), width: num(params.width, 100), height: num(params.height, 100) };
    ['dir', 'align', 'pack', 'fit', 'wrap', 'accepts', 'on'].forEach(k => { if (params[k] !== undefined && params[k] !== '') spec[k] = params[k]; });
    if (params.gap !== undefined && params.gap !== '') spec.gap = num(params.gap, GLUE_DEFAULTS.gap);
    return spec;
}

/** The .layout block of one layout, as written in layouts.gl. */
export function serializeLayout(layout, encode) {
    // formulas always quoted (x:"=split"), as elements' are
    const quote = (v) => (typeof v === 'string' && v.trim().startsWith('=') ? `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : encode(v));
    const p = Object.entries(layout.params || {}).map(([k, v]) => `${k}:${quote(v)}`).join(' ');
    const lines = [`.layout {${layout.name}}${layout.label && layout.label !== layout.name ? ` label:${quote(layout.label)}` : ''}${layout.title === 'own' ? ' title:own' : ''}${p ? ` ${p}` : ''}`];
    (layout.glues || []).forEach(g => {
        const parts = GLUE_KEYS.filter(k => g[k] !== undefined && g[k] !== '').map(k => `${k}:${quote(g[k])}`);
        lines.push(`\t.glue {${g.name}} ${parts.join(' ')}`);
    });
    return lines;
}

/** The glue `ref` (a name or an id) names, among `glues`. */
export function findGlue(glues, ref) {
    if (ref === undefined || ref === null || ref === '') return null;
    const r = String(ref);
    return glues.find(g => g.name === r) || glues.find(g => g.id !== undefined && g.id !== null && String(g.id) === r) || null;
}

/** What an object writes in on: for glue `g` (its name, else its id). */
export const glueRef = (g) => (g.name ? g.name : String(g.id));

/**
 * For writing a slide (core/gl/glformat.js): does `el` take its size from
 * the glue it hangs from (fit:fill)? Then its width / height aren't
 * written; otherwise they are (only its x / y come from the glue).
 * Pure: works from the slide, its layout (`getLayout(name)`) and the
 * project's masters.
 */
export function sizedByGlue(el, slide, masters = [], getLayout = () => null) {
    if (!el || !el.on || !slide) return false;
    const own = (slide.elements || []).filter(x => x.type === 'glue');
    const layout = slide.layout ? getLayout(slide.layout) : null;
    const isMaster = masters.includes(slide);
    const master = isMaster || slide.master === 'none' ? null : (slide.master && masters.find(m => m.name === slide.master)) || masters[0];
    const glues = [...own, ...(layout ? layout.glues : []), ...(master ? (master.elements || []).filter(x => x.type === 'glue') : [])];
    return sizesMembers(findGlue(glues, el.on));
}
