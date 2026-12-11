// ============================================================
// core/liveEngine.js — Variables, formulas and plots that work the same
// in the editor and in an exported HTML file. No imports: the export
// (export/html.js) inlines this file into the presentation.
//
//   formatValue(v, fmt)            12.3456 / '%.2f' -> '12.35'
//   compileFormula(code, lang)     { evaluate(vars) -> (x -> y), names, error }
//   plotSvg(spec, vars)            the <svg> of a plot (axes, ticks, curves)
//   plotLayout(spec)               where its drawing area is (labels around it)
//   liveUpdate(root, vars)         after a slider moved: the values shown in
//                                  text (data-glvar) and the plots redrawn
//   bindSliders(root, vars, cb)    sliders (input[data-glslider]) set vars
//   controlStarts(root)            where the controls of a slide start
//
// Formulas are read by a small parser for each language (lang:python,
// lang:latex) into one expression tree, evaluated by a closure tree:
// nothing ever goes through eval / Function, so a shared .gl file or an
// exported HTML can only compute numbers.
// ============================================================

// ---------- numbers ----------

/** Exponent notation as Python writes it: 1.50e+03 (at least two exponent digits). */
export function expNotation(v, digits) {
    return v.toExponential(digits).replace(/e([+-])(\d)$/, 'e$10$2');
}

/** A value as text: a printf-style format (%.2f %.3e %.4g %d %.1%), else a short number. */
export function formatValue(v, fmt) {
    // true / false (a checkbox): its words, "on|off", else true / false
    if (typeof v === 'boolean') {
        const words = String(fmt || '').includes('|') ? String(fmt).split('|') : ['true', 'false'];
        return (v ? words[0] : words[1] ?? '').trim();
    }
    if (Array.isArray(v)) return v.map(x => formatValue(x)).join(', '); // several choices
    if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k}: ${formatValue(x, fmt)}`).join(', '); // a record
    if (typeof v !== 'number') return String(v ?? '');
    if (!Number.isFinite(v)) return Number.isNaN(v) ? 'NaN' : (v > 0 ? '∞' : '−∞');
    const m = String(fmt || '').match(/^%?(\.(\d+))?([fegd%])$/);
    let s;
    if (m) {
        const p = m[2] !== undefined ? Number(m[2]) : 2;
        switch (m[3]) {
            case 'f': s = v.toFixed(p); break;
            case 'e': s = expNotation(v, p); break;
            case 'g': s = String(Number(v.toPrecision(Math.max(1, p)))); break;
            case 'd': s = String(Math.round(v)); break;
            case '%': s = `${(v * 100).toFixed(p)}%`; break;
            default: s = String(v);
        }
    } else {
        s = Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(6)));
    }
    return s.replace(/^-/, '−');
}

// ---------- math functions ----------

function erf(x) {
    // Abramowitz & Stegun 7.1.26 (error < 1.5e-7)
    const s = Math.sign(x);
    const a = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * a);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return s * y;
}

function gamma(z) {
    // Lanczos approximation
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    const g = 7;
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
        -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    z -= 1;
    let x = c[0];
    for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
    const t = z + g + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
}

/** round(x, n) as Python and numpy: n decimals, halves to the even neighbour (round(2.5) = 2). */
export function roundHalfEven(x, n = 0) {
    const m = 10 ** (Math.round(Number(n)) || 0);
    const v = Number(x) * m;
    const r = Math.abs(v % 1) === 0.5 ? 2 * Math.round(v / 2) : Math.round(v);
    return r / m;
}

/** n!, exact for whole numbers (factorial(5) == 120), else Γ(n + 1). */
function factorial(n) {
    if (Number.isInteger(n) && n >= 0 && n <= 170) { let f = 1; for (let k = 2; k <= n; k++) f *= k; return f; }
    return gamma(n + 1);
}

export const FUNCTIONS = {
    exp: Math.exp, log: (x, b) => (b === undefined ? Math.log(x) : Math.log(x) / Math.log(b)),
    ln: Math.log, log10: Math.log10, log2: Math.log2, log1p: Math.log1p, expm1: Math.expm1,
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, fabs: Math.abs,
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, atan2: Math.atan2, arctan2: Math.atan2,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
    arcsinh: Math.asinh, arccosh: Math.acosh, arctanh: Math.atanh,
    sec: (x) => 1 / Math.cos(x), csc: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x),
    floor: Math.floor, ceil: Math.ceil, round: roundHalfEven, trunc: Math.trunc, sign: Math.sign,
    min: (...a) => Math.min(...spread(a)), max: (...a) => Math.max(...spread(a)), pow: Math.pow, power: Math.pow, hypot: Math.hypot,
    // lists and records (named tuples): their length, keys, values, sum, mean
    len: (v) => (Array.isArray(v) || typeof v === 'string' ? v.length : isRecord(v) ? Object.keys(v).length : 0),
    keys: (v) => (isRecord(v) ? Object.keys(v) : Array.isArray(v) ? v.map((_, i) => i) : []),
    values: (v) => (isRecord(v) ? Object.values(v) : Array.isArray(v) ? v.slice() : []),
    sum: (...a) => spread(a).reduce((x, y) => x + Number(y), 0),
    mean: (...a) => { const v = spread(a); return v.length ? v.reduce((x, y) => x + Number(y), 0) / v.length : NaN; },
    sorted: (v) => (Array.isArray(v) ? v.slice().sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)) : isRecord(v) ? Object.values(v).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)) : []),
    str: (v) => formatValue(v),
    erf, erfc: (x) => 1 - erf(x), gamma, factorial,
    clip: (x, a, b) => Math.min(Math.max(x, a), b),
    where: (c, a, b) => (c ? a : b),
    heaviside: (x, h0 = 0.5) => (x > 0 ? 1 : x < 0 ? 0 : h0),
    sinc: (x) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)),
    degrees: (x) => x * 180 / Math.PI, radians: (x) => x * Math.PI / 180, deg2rad: (x) => x * Math.PI / 180,
    mod: (a, b) => ((a % b) + b) % b, float: Number, int: Math.trunc,
    // colours: the i-th theme colour; a colour along a colour map (cmap(err, 0, 0.1, 'magma'))
    palette: (i) => { const list = THEME.list.length ? THEME.list : PALETTE; const k = Math.round(Number(i) || 0); return list[((k % list.length) + list.length) % list.length]; },
    cmap: (v, lo = 0, hi = 1, name = 'viridis') => `#${colormap(String(name), (Number(v) - lo) / ((hi - lo) || 1)).map(c => c.toString(16).padStart(2, '0')).join('')}`,
};

// ---------- variables written as .name = expression (core/variables.js) ----------

/** A record's fields as dotted names (res = {adam: {acc: 1}} -> res.adam = {acc: 1}, res.adam.acc = 1). */
function flattenInto(out, name, value) {
    out[name] = value;
    if (isRecord(value)) Object.entries(value).forEach(([k, v]) => flattenInto(out, `${name}.${k}`, v));
}

/**
 * Values of the variables written as .name = expression, in the order
 * their names need (reactive, like a spreadsheet), over `base` (files,
 * inputs, animations). A constant (no names) gives way to a variable of
 * the same name in `base` (a slider's start); a computed one is computed
 * over it. defs: { name: source (a string: an expression) | value }.
 * Returns { values (base and these, records spread into dotted names),
 * errors: { name: message } }.
 */
export function evaluateDefinitions(defs, base = {}) {
    const values = { ...base };
    const errors = {};
    const compiled = {};
    Object.entries(defs || {}).forEach(([name, src]) => {
        if (typeof src !== 'string') { compiled[name] = { value: src, names: [] }; return; }
        // one expression: its continuation lines (tab-indented in the file) go on the same line
        const f = compileFormula(src.replace(/\s*\n\s*/g, ' '), 'python');
        compiled[name] = f.error ? { error: f.error, names: [] } : { f, names: f.names };
    });
    const defined = new Set(Object.keys(compiled));
    // dotted definitions (res.adam) answer to their record's name (res) too
    const owner = (n) => { if (defined.has(n)) return n; const hit = [...defined].find(d => d.startsWith(`${n}.`) || n.startsWith(`${d}.`)); return hit || null; };
    const deps = {};
    Object.entries(compiled).forEach(([name, c]) => { deps[name] = [...new Set(c.names.map(owner).filter(d => d && d !== name))]; });
    // in the order they need: names first; a cycle is flagged on each of its names
    const order = [];
    const state = {};
    const visit = (n, stack) => {
        if (state[n] === 2) return;
        if (state[n] === 1) { stack.slice(stack.indexOf(n)).forEach(m => { errors[m] = `a cycle: ${stack.slice(stack.indexOf(n)).concat(n).join(' → ')}`; }); return; }
        state[n] = 1;
        deps[n].forEach(d => visit(d, stack.concat(n)));
        state[n] = 2;
        order.push(n);
    };
    Object.keys(compiled).forEach(n => visit(n, []));
    order.forEach(name => {
        const c = compiled[name];
        if (errors[name]) return;
        if (c.error) { errors[name] = c.error; return; }
        if (!c.f) {
            if (!(name in base)) flattenInto(values, name, c.value);
            return;
        }
        if (!c.names.length && name in base) return; // a constant: an input of that name wins
        const missing = c.names.filter(n => !(n in values) && !(n in CONSTANTS));
        if (missing.length) { errors[name] = `unknown name${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}${hintFor(missing[0], values)}`; return; }
        try {
            const v = c.f.exec(Object.assign(Object.create(null), values));
            flattenInto(values, name, typeof v === 'boolean' ? v : v);
        } catch (e) {
            errors[name] = e.message;
        }
    });
    return { values: withRecords(values), errors };
}

/** Records for dotted names (summary.adam.acc -> summary = {adam: {acc}}, summary.adam = {acc}), where not set to something else. */
export function withRecords(vars) {
    const out = { ...vars };
    const roots = {};
    Object.keys(vars).forEach(name => {
        if (!name.includes('.')) return;
        const parts = name.split('.');
        // a plain value at a prefix (x = 3 and x.y = 1): no record there
        for (let k = 1; k < parts.length; k++) {
            const prefix = parts.slice(0, k).join('.');
            if (prefix in vars && !isRecord(vars[prefix])) return;
        }
        let node = roots;
        for (let k = 0; k < parts.length - 1; k++) {
            if (!isRecord(node[parts[k]])) node[parts[k]] = {};
            node = node[parts[k]];
        }
        const leaf = parts[parts.length - 1];
        if (!(leaf in node) || !isRecord(vars[name])) node[leaf] = isRecord(vars[name]) ? { ...vars[name], ...(isRecord(node[leaf]) ? node[leaf] : {}) } : vars[name];
    });
    const assign = (node, prefix) => Object.entries(node).forEach(([k, v]) => {
        if (!isRecord(v)) return;
        const name = prefix ? `${prefix}.${k}` : k;
        if (!(name in vars) || isRecord(vars[name])) out[name] = v;
        assign(v, name);
    });
    assign(roots, '');
    return out;
}

/** " (did you mean res[pick]?)" for res.pick when res has no field pick but pick is a variable. */
export function hintFor(name, vars) {
    const m = /^(.+)\.([A-Za-z_]\w*)$/.exec(String(name || ''));
    if (!m) return '';
    const [, base, last] = m;
    const isRec = (base in vars && isRecord(vars[base])) || Object.keys(vars).some(k => k.startsWith(`${base}.`));
    return isRec && last in vars ? ` (did you mean ${base}[${last}]?)` : '';
}

// ---------- colours ----------

// The project's theme colours (core/colors.js; the exported page is given them): @name and palette(i).
let THEME = { names: {}, list: [] };
export function setThemeColors(entries) {
    const list = Array.isArray(entries) ? entries.filter(e => e && e.color) : [];
    THEME = { names: Object.fromEntries(list.map(e => [e.name, e.color])), list: list.map(e => e.color) };
}

/** A colour as CSS: a theme colour (@primary) as its value. */
export function cssColor(v) {
    const s = String(v ?? '').trim();
    if (s.startsWith('@')) return THEME.names[s.slice(1)] || '#ff00ff';
    return s;
}

// the colour settings an object can take a formula for, and where each goes on its node
// the element settings that are colours (in the app: core/gl/elements.js COLOR_PARAMS, given by setColorKeys)
export const COLOR_KEYS = ['bg', 'borderCol', 'fontColor', 'stroke', 'fill', 'accent'];
export function setColorKeys(keys) {
    keys.forEach(k => { if (!COLOR_KEYS.includes(k)) COLOR_KEYS.push(k); });
}

/** Puts colour setting `key` = `value` on an element's node (canvas or exported page). */
export function applyColor(node, key, value) {
    const c = cssColor(value);
    if (!c) return;
    const fill = node.querySelector(':scope > .shape-fill');
    const path = node.querySelector(':scope > svg.path-svg > path');
    if (key === 'bg') (fill || node).style.backgroundColor = c;
    else if (key === 'borderCol') (fill || node).style.borderColor = c;
    else if (key === 'fontColor') node.style.color = c;
    else if (key === 'stroke' && path) path.setAttribute('stroke', c);
    else if (key === 'fill' && path && path.getAttribute('fill') !== 'none') path.setAttribute('fill', c);
    else if (key === 'accent') node.querySelectorAll('input, select').forEach(i => { i.style.accentColor = c; });
}
// Random numbers (histograms sampled from a formula): a seeded generator, so a
// slider moving the distribution moves the same draws instead of new noise.
function mulberry32(seed) {
    let a = (Number(seed) || 1) >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
let rng = mulberry32(1);
/** np.random.seed(n): the generator starts again at n. */
export function reseed(seed) {
    rng = mulberry32(seed);
}

/** Runs `fn` with the random generator started at `seed`. */
export function seeded(seed, fn) {
    const previous = rng;
    rng = mulberry32(seed);
    try {
        return fn();
    } finally {
        rng = previous;
    }
}
const normal = (mu = 0, sigma = 1) => {
    const u = 1 - rng();
    const v = rng();
    return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
Object.assign(FUNCTIONS, {
    rand: () => rng(), random: () => rng(), uniform: (a = 0, b = 1) => a + (b - a) * rng(),
    normal, gauss: normal, randn: () => normal(),
    lognormal: (mu = 0, sigma = 1) => Math.exp(normal(mu, sigma)),
    exponential: (scale = 1) => -scale * Math.log(1 - rng()), expovariate: (rate = 1) => -Math.log(1 - rng()) / rate,
    poisson: (lam = 1) => {
        if (lam > 50) return Math.max(0, Math.round(normal(lam, Math.sqrt(lam))));
        const l = Math.exp(-lam);
        let k = 0;
        let p = 1;
        do { k++; p *= rng(); } while (p > l);
        return k - 1;
    },
    binomial: (n = 1, p = 0.5) => { let k = 0; for (let i = 0; i < n; i++) if (rng() < p) k++; return k; },
    randint: (a, b) => a + Math.floor(rng() * (b - a + 1)),
});

/** Names a formula can call, and the constants (suggestions in the formula editors). */
export function formulaNames() {
    return { functions: Object.keys(FUNCTIONS).sort(), constants: Object.keys(CONSTANTS).filter(k => !['True', 'False', 'infty'].includes(k)) };
}

const CONSTANTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, inf: Infinity, nan: NaN, True: 1, False: 0, infty: Infinity };

// ---------- the expression tree and its evaluation ----------
// Nodes: {t:'num', v} {t:'name', n} {t:'neg', a} {t:'not', a}
//        {t:'op', op, a, b} {t:'call', f, args} {t:'if', c, a, b}

class FormulaError extends Error {
    constructor(message, line) {
        super(message);
        this.line = line;
    }
}

const BINARY = {
    '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b,
    '//': (a, b) => Math.floor(a / b), '%': (a, b) => ((a % b) + b) % b, '**': Math.pow,
    '<': (a, b) => (a < b ? 1 : 0), '<=': (a, b) => (a <= b ? 1 : 0), '>': (a, b) => (a > b ? 1 : 0),
    '>=': (a, b) => (a >= b ? 1 : 0), '==': (a, b) => (same(a, b) ? 1 : 0), '!=': (a, b) => (same(a, b) ? 0 : 1),
    // 'Adam' in opts (a choice of several), 'da' in name (a text)
    in: (a, b) => (Array.isArray(b) ? (b.some(x => same(x, a)) ? 1 : 0) : typeof b === 'string' ? (b.includes(String(a)) ? 1 : 0) : isRecord(b) ? (String(a) in b ? 1 : 0) : 0),
};

/** A record: a plain object (not a list). */
function isRecord(v) {
    return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** The numbers of max(…), sum(…)…: lists and records opened up. */
function spread(args) {
    const out = [];
    const add = (v) => { if (Array.isArray(v)) v.forEach(add); else if (isRecord(v)) Object.values(v).forEach(add); else out.push(v); };
    args.forEach(add);
    return out;
}

/** Equal as Python would say: true == 1, '2' isn't 2. */
function same(a, b) {
    const n = (v) => (typeof v === 'boolean' ? (v ? 1 : 0) : v);
    return n(a) === n(b);
}

/** A function (env -> number) for a node. */
function compileNode(node) {
    switch (node.t) {
        case 'num': { const v = node.v; return () => v; }
        case 'name': {
            const n = node.n;
            return (env) => {
                if (n in env) return env[n];
                if (n in CONSTANTS) return CONSTANTS[n];
                throw new FormulaError(`unknown name: ${n}`);
            };
        }
        case 'list': {
            const items = node.args.map(compileNode);
            return (env) => items.map(f => f(env));
        }
        case 'record': {
            const items = node.args.map(compileNode);
            const keys = node.keys;
            return (env) => { const o = {}; keys.forEach((k, i) => { o[k] = items[i](env); }); return o; };
        }
        case 'path': {
            const parts = node.parts.map(part => (typeof part === 'string' ? part : compileNode(part.e)));
            return (env) => {
                let name = parts[0];
                let value;
                let isValue = false;
                for (let k = 1; k < parts.length; k++) {
                    const part = parts[k];
                    if (typeof part === 'string') {
                        if (isValue) throw new FormulaError(`.${part}: only names have parts`);
                        name += `.${part}`;
                        continue;
                    }
                    const key = part(env);
                    if (!isValue && name in env && (Array.isArray(env[name]) || typeof env[name] === 'string')) { value = env[name]; isValue = true; }
                    if (isValue && isRecord(value)) {
                        // a record: its field (a record value went on with a key)
                        if (!(String(key) in value)) throw new FormulaError(`no field ${key}`);
                        value = value[String(key)];
                        continue;
                    }
                    if (isValue) {
                        if (!(Array.isArray(value) || typeof value === 'string')) throw new FormulaError('only a list, a text or a record has elements');
                        const i = Math.trunc(Number(key));
                        value = value[i < 0 ? value.length + i : i];
                        if (value === undefined) throw new FormulaError(`no element ${key}`);
                    } else name += `.${typeof key === 'boolean' ? (key ? 'True' : 'False') : key}`;
                }
                if (isValue) return value;
                if (name in env) return env[name];
                throw new FormulaError(`unknown name: ${name}`);
            };
        }
        case 'neg': { const a = compileNode(node.a); return (env) => -a(env); }
        case 'not': { const a = compileNode(node.a); return (env) => (a(env) ? 0 : 1); }
        case 'and': { const a = compileNode(node.a); const b = compileNode(node.b); return (env) => (a(env) ? b(env) : 0); }
        case 'or': { const a = compileNode(node.a); const b = compileNode(node.b); return (env) => (a(env) || b(env)); }
        case 'if': {
            const c = compileNode(node.c); const a = compileNode(node.a); const b = compileNode(node.b);
            return (env) => (c(env) ? a(env) : b(env));
        }
        case 'op': {
            const f = BINARY[node.op];
            const a = compileNode(node.a); const b = compileNode(node.b);
            return (env) => f(a(env), b(env));
        }
        case 'call': {
            const f = FUNCTIONS[node.f];
            if (!f) throw new FormulaError(`unknown function: ${node.f}`);
            const args = node.args.map(compileNode);
            if (args.length === 1) { const a = args[0]; return (env) => f(a(env)); }
            return (env) => f(...args.map(a => a(env)));
        }
        default: throw new FormulaError('cannot read this formula');
    }
}

function namesIn(node, out = new Set()) {
    if (!node || typeof node !== 'object') return out;
    if (node.t === 'name') out.add(node.n);
    // results[opt].acc: only the names inside the brackets are known beforehand
    if (node.t === 'path') node.parts.forEach(part => { if (typeof part !== 'string') namesIn(part.e, out); });
    for (const k of ['a', 'b', 'c']) if (node[k]) namesIn(node[k], out);
    (node.args || []).forEach(a => namesIn(a, out));
    return out;
}

// ---------- lang:python ----------

const PY_TOKEN = /\s*(?:(\d+(?:_\d+)*(?:\.\d*)?(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)|(\*\*|\/\/|<=|>=|==|!=|[-+*/%()<>,=[\]{}:])|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|\.([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*))/y;
const PY_MODULES = /^(?:(?:np|numpy)\.random\.|random\.|math\.|np\.|numpy\.|scipy\.special\.|special\.|sp\.|cmath\.)/;

function tokenizePython(src, line) {
    const out = [];
    let i = 0;
    PY_TOKEN.lastIndex = 0;
    while (i < src.length) {
        if (/^\s*$/.test(src.slice(i))) break;
        PY_TOKEN.lastIndex = i;
        const m = PY_TOKEN.exec(src);
        if (!m) throw new FormulaError(`can't read “${src.slice(i).trim().slice(0, 12)}”`, line);
        if (m[1] !== undefined) out.push({ k: 'num', v: Number(m[1].replace(/_/g, '')) });
        else if (m[2] !== undefined) {
            const word = m[2].replace(PY_MODULES, '');
            out.push(['and', 'or', 'not', 'if', 'else', 'in'].includes(word) ? { k: 'op', v: word } : { k: 'name', v: word });
        } else if (m[4] !== undefined) out.push({ k: 'str', v: m[4].slice(1, -1).replace(/\\(.)/g, '$1') });
        else if (m[5] !== undefined) out.push({ k: 'attr', v: m[5] }); // .acc after results[opt]
        else out.push({ k: 'op', v: m[3] });
        i = PY_TOKEN.lastIndex;
    }
    return out;
}

function parsePythonExpr(tokens, line) {
    let p = 0;
    const peek = () => tokens[p];
    const isOp = (v) => tokens[p] && tokens[p].k === 'op' && tokens[p].v === v;
    const expect = (v) => {
        if (!isOp(v)) throw new FormulaError(`expected “${v}”`, line);
        p++;
    };
    const ternary = () => {
        const a = orExpr();
        if (isOp('if')) {
            p++;
            const c = orExpr();
            expect('else');
            const b = ternary();
            return { t: 'if', c, a, b };
        }
        return a;
    };
    const orExpr = () => {
        let a = andExpr();
        while (isOp('or')) { p++; a = { t: 'or', a, b: andExpr() }; }
        return a;
    };
    const andExpr = () => {
        let a = notExpr();
        while (isOp('and')) { p++; a = { t: 'and', a, b: notExpr() }; }
        return a;
    };
    const notExpr = () => {
        if (isOp('not')) { p++; return { t: 'not', a: notExpr() }; }
        return compare();
    };
    const compare = () => {
        let a = sum();
        let right = null; // the last compared term: 0 < x < 1 is 0 < x and x < 1, as in Python
        for (;;) {
            if (peek() && peek().k === 'op' && ['<', '<=', '>', '>=', '==', '!='].includes(peek().v)) {
                const op = tokens[p++].v;
                const b = sum();
                a = right ? { t: 'and', a, b: { t: 'op', op, a: right, b } } : { t: 'op', op, a, b };
                right = b;
            } else if (isOp('in')) {
                p++;
                a = { t: 'op', op: 'in', a, b: sum() };
            } else if (isOp('not') && tokens[p + 1] && tokens[p + 1].k === 'op' && tokens[p + 1].v === 'in') {
                p += 2;
                a = { t: 'not', a: { t: 'op', op: 'in', a, b: sum() } };
            } else return a;
        }
    };
    const sum = () => {
        let a = product();
        while (isOp('+') || isOp('-')) { const op = tokens[p++].v; a = { t: 'op', op, a, b: product() }; }
        return a;
    };
    const product = () => {
        let a = unary();
        while (isOp('*') || isOp('/') || isOp('//') || isOp('%')) { const op = tokens[p++].v; a = { t: 'op', op, a, b: unary() }; }
        return a;
    };
    const unary = () => {
        if (isOp('-')) { p++; return { t: 'neg', a: unary() }; }
        if (isOp('+')) { p++; return unary(); }
        return power();
    };
    const power = () => {
        const base = atom();
        if (isOp('**')) { p++; return { t: 'op', op: '**', a: base, b: unary() }; }
        return base;
    };
    const atom = () => {
        const tok = tokens[p];
        if (!tok) throw new FormulaError('the formula ends too early', line);
        if (tok.k === 'num') { p++; return { t: 'num', v: tok.v }; }
        if (tok.k === 'str') { p++; return { t: 'num', v: tok.v }; } // a text value (compared with ==, in)
        if (tok.k === 'name') {
            p++;
            if (isOp('(')) {
                p++;
                const args = [];
                if (!isOp(')')) {
                    args.push(ternary());
                    while (isOp(',')) { p++; args.push(ternary()); }
                }
                expect(')');
                if (!FUNCTIONS[tok.v]) throw new FormulaError(`unknown function: ${tok.v}`, line);
                return { t: 'call', f: tok.v, args };
            }
            // results[opt].acc: the name results.<opt's value>.acc (opts[0]: an element of a list)
            if (isOp('[')) {
                const parts = [tok.v];
                while (isOp('[') || (tokens[p] && tokens[p].k === 'attr')) {
                    if (tokens[p].k === 'attr') { parts.push(tokens[p++].v); continue; }
                    p++;
                    parts.push({ e: ternary() });
                    expect(']');
                }
                return { t: 'path', parts };
            }
            return { t: 'name', n: tok.v };
        }
        if (isOp('(')) {
            p++;
            const e = ternary();
            expect(')');
            return e;
        }
        // a list: [1, 2, 'a']
        if (isOp('[')) {
            p++;
            const args = [];
            while (!isOp(']')) {
                args.push(ternary());
                if (!isOp(',')) break;
                p++;
            }
            expect(']');
            return { t: 'list', args };
        }
        // a record (a named tuple): {adam: 0.91, 'my run': 1, opt: {lr: 0.01}}
        if (isOp('{')) {
            p++;
            const keys = [];
            const args = [];
            while (!isOp('}')) {
                const k = tokens[p];
                if (!k || (k.k !== 'name' && k.k !== 'str' && k.k !== 'num')) throw new FormulaError('a record\'s keys are names or texts: {adam: 0.91}', line);
                p++;
                expect(':');
                keys.push(String(k.v));
                args.push(ternary());
                if (!isOp(',')) break;
                p++;
            }
            expect('}');
            return { t: 'record', keys, args };
        }
        throw new FormulaError(`unexpected “${tok.v}”`, line);
    };
    const tree = ternary();
    if (p < tokens.length) throw new FormulaError(`unexpected “${tokens[p].v}”`, line);
    return tree;
}

/** Statements of lang:python: [{ name | null, tree }]. */
/** A line without its # comment (a # inside quotes, '#dc2626', is text). */
export function withoutComment(line) {
    let quote = null;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (quote) {
            if (c === '\\') i++;
            else if (c === quote) quote = null;
        } else if (c === "'" || c === '"') quote = c;
        else if (c === '#') return line.slice(0, i);
    }
    return line;
}

function parsePython(code) {
    const statements = [];
    let pending = '';
    let pendingLine = 0;
    String(code || '').split('\n').forEach((raw, i) => {
        const text = withoutComment(raw).trim();
        if (!text && !pending) return;
        if (!pending) pendingLine = i + 1;
        pending = pending ? `${pending} ${text}` : text;
        const depth = (pending.match(/\(/g) || []).length - (pending.match(/\)/g) || []).length;
        if (depth > 0 || /[\\,+\-*/]$/.test(pending)) { pending = pending.replace(/\\$/, ''); return; }
        statements.push(pythonStatement(pending, pendingLine));
        pending = '';
    });
    if (pending) statements.push(pythonStatement(pending, pendingLine));
    return statements;
}

function pythonStatement(text, line) {
    const m = text.match(/^(?:return\s+)?(?:([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=))?\s*([\s\S]+)$/);
    const name = m && m[1] ? m[1] : null;
    const body = m ? m[2] : text;
    return { name, tree: parsePythonExpr(tokenizePython(body, line), line), line };
}

// ---------- lang:latex ----------

const GREEK = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta', 'iota', 'kappa',
    'lambda', 'mu', 'nu', 'xi', 'rho', 'varrho', 'sigma', 'varsigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega',
    'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega', 'ell'];
const LATEX_FUNCS = { sin: 'sin', cos: 'cos', tan: 'tan', sec: 'sec', csc: 'csc', cot: 'cot', arcsin: 'asin', arccos: 'acos',
    arctan: 'atan', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', exp: 'exp', ln: 'log', log: 'log', lg: 'log10',
    max: 'max', min: 'min', erf: 'erf', sgn: 'sign', operatorname: null };
const LATEX_IGNORE = new Set([',', ';', ':', '!', ' ', 'quad', 'qquad', 'displaystyle', 'textstyle', 'limits', 'left', 'right',
    'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'mathrm_space']);

function tokenizeLatex(src, line) {
    const out = [];
    let i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (/\s/.test(ch)) { i++; continue; }
        if (ch === '\\') {
            const m = src.slice(i + 1).match(/^([A-Za-z]+|.)/);
            if (!m) throw new FormulaError('a lone \\ at the end', line);
            i += 1 + m[1].length;
            if (LATEX_IGNORE.has(m[1])) continue;
            if (m[1] === '{' || m[1] === '}') { out.push({ k: 'op', v: m[1] === '{' ? '(' : ')' }); continue; }
            if (m[1] === '\\') { out.push({ k: 'op', v: ';' }); continue; }
            out.push({ k: 'cmd', v: m[1] });
            continue;
        }
        const num = src.slice(i).match(/^(\d+(?:\.\d*)?|\.\d+)/);
        if (num) { out.push({ k: 'num', v: Number(num[1]) }); i += num[1].length; continue; }
        if (/[A-Za-z]/.test(ch)) { out.push({ k: 'letter', v: ch }); i++; continue; }
        if ('+-*/^_(){}[]|=,<>!'.includes(ch)) { out.push({ k: 'op', v: ch }); i++; continue; }
        throw new FormulaError(`can't read “${ch}”`, line);
    }
    return out;
}

function parseLatexExpr(tokens, line) {
    let p = 0;
    let absDepth = 0;
    const tok = () => tokens[p];
    const isOp = (v) => tokens[p] && tokens[p].k === 'op' && tokens[p].v === v;
    const isCmd = (v) => tokens[p] && tokens[p].k === 'cmd' && tokens[p].v === v;
    const expect = (v) => {
        if (!isOp(v)) throw new FormulaError(`expected “${v}”`, line);
        p++;
    };
    const group = () => {           // {…} or one token
        if (isOp('{')) { p++; const e = sum(); expect('}'); return e; }
        return atomNoImplicit();
    };
    const textGroup = () => {       // {name} as text
        expect('{');
        let s = '';
        while (tok() && !isOp('}')) { const t = tokens[p++]; s += t.k === 'num' ? String(t.v) : t.v; }
        expect('}');
        return s;
    };
    const sum = () => {
        let a = term();
        while (isOp('+') || isOp('-')) { const op = tokens[p++].v; a = { t: 'op', op, a, b: term() }; }
        return a;
    };
    const startsFactor = () => {
        const t = tok();
        if (!t) return false;
        if (t.k === 'num' || t.k === 'letter') return true;
        if (t.k === 'cmd') return !['cdot', 'times', 'div', 'right'].includes(t.v);
        if (t.k === 'op') return t.v === '(' || t.v === '[' || t.v === '{' || (t.v === '|' && absDepth === 0);
        return false;
    };
    const term = (stopAtFunction = false) => {
        let a = unary();
        for (;;) {
            if (isCmd('cdot') || isCmd('times') || isOp('*')) { p++; a = { t: 'op', op: '*', a, b: unary() }; continue; }
            if (isCmd('div') || isOp('/')) { p++; a = { t: 'op', op: '/', a, b: unary() }; continue; }
            if (startsFactor()) {
                if (stopAtFunction && tok().k === 'cmd' && tok().v in LATEX_FUNCS) break;
                a = { t: 'op', op: '*', a, b: power() };
                continue;
            }
            break;
        }
        return a;
    };
    const unary = () => {
        if (isOp('-')) { p++; return { t: 'neg', a: unary() }; }
        if (isOp('+')) { p++; return unary(); }
        return power();
    };
    const power = () => {
        let base = atom();
        if (isOp('^')) {
            p++;
            const exp = isOp('-') ? (p++, { t: 'neg', a: group() }) : group();
            if (base.t === 'name' && base.n === 'e') return { t: 'call', f: 'exp', args: [exp] };
            base = { t: 'op', op: '**', a: base, b: exp };
        }
        if (isOp('!')) { p++; base = { t: 'call', f: 'factorial', args: [base] }; }
        return base;
    };
    const subscript = (name) => {
        if (!isOp('_')) return name;
        p++;
        if (isOp('{')) return `${name}_${textGroup()}`;
        const t = tokens[p++];
        if (!t) throw new FormulaError('a _ at the end', line);
        return `${name}_${t.k === 'num' ? t.v : t.v}`;
    };
    const fnArgument = () => {
        if (isOp('(') || isOp('[')) {
            const close = isOp('(') ? ')' : ']';
            p++;
            const args = [sum()];
            while (isOp(',')) { p++; args.push(sum()); }
            expect(close);
            return args;
        }
        return [term(true)];
    };
    const atomNoImplicit = () => {
        const t = tok();
        if (!t) throw new FormulaError('the formula ends too early', line);
        if (t.k === 'num') { p++; return { t: 'num', v: t.v }; }
        if (t.k === 'letter') { p++; return { t: 'name', n: subscript(t.v) }; }
        return atom();
    };
    const atom = () => {
        const t = tok();
        if (!t) throw new FormulaError('the formula ends too early', line);
        if (t.k === 'num' || t.k === 'letter') return atomNoImplicit();
        if (t.k === 'op') {
            if (t.v === '(' || t.v === '[' || t.v === '{') {
                const close = { '(': ')', '[': ']', '{': '}' }[t.v];
                p++;
                const e = sum();
                expect(close);
                return e;
            }
            if (t.v === '|') {
                p++;
                absDepth++;
                const e = sum();
                absDepth--;
                expect('|');
                return { t: 'call', f: 'abs', args: [e] };
            }
            throw new FormulaError(`unexpected “${t.v}”`, line);
        }
        // a command
        p++;
        const c = t.v;
        if (c === 'frac' || c === 'dfrac' || c === 'tfrac') return { t: 'op', op: '/', a: group(), b: group() };
        if (c === 'sqrt') {
            if (isOp('[')) {
                p++;
                const n = sum();
                expect(']');
                return { t: 'op', op: '**', a: group(), b: { t: 'op', op: '/', a: { t: 'num', v: 1 }, b: n } };
            }
            return { t: 'call', f: 'sqrt', args: [group()] };
        }
        if (c === 'pi') return { t: 'name', n: 'pi' };
        if (c === 'infty') return { t: 'num', v: Infinity };
        if (c === 'mathrm' || c === 'text' || c === 'mathit' || c === 'operatorname') {
            const name = subscript(textGroup());
            if (FUNCTIONS[name] && (isOp('(') || isOp('['))) return { t: 'call', f: name, args: fnArgument() };
            return { t: 'name', n: name };
        }
        if (c in LATEX_FUNCS) {
            let exponent = null;
            if (isOp('^')) { p++; exponent = group(); }
            const call = { t: 'call', f: LATEX_FUNCS[c], args: fnArgument() };
            return exponent ? { t: 'op', op: '**', a: call, b: exponent } : call;
        }
        if (GREEK.includes(c)) return { t: 'name', n: subscript(c) };
        throw new FormulaError(`\\${c} isn't understood in a formula`, line);
    };
    const tree = sum();
    if (p < tokens.length) throw new FormulaError(`unexpected “${tokens[p].v}”`, line);
    return tree;
}

/** Statements of lang:latex: lines (or \\) of "name = …", "f(x) = …" or a bare expression. */
function parseLatex(code) {
    const statements = [];
    String(code || '').replace(/\$/g, '').split('\n').forEach((raw, i) => {
        raw.split(/\\\\/).forEach(part => {
            const text = part.replace(/%.*$/, '').trim();
            if (!text) return;
            const tokens = tokenizeLatex(text, i + 1);
            const eq = tokens.findIndex(t => t.k === 'op' && t.v === '=');
            let name = null;
            let rhs = tokens;
            if (eq >= 0) {
                const lhs = tokens.slice(0, eq);
                rhs = tokens.slice(eq + 1);
                // "y =", "\sigma_2 =": a name; "f(x) =" or anything else: the output
                if (lhs.length && (lhs[0].k === 'letter' || lhs[0].k === 'cmd') && !lhs.some(t => t.k === 'op' && t.v === '(')) {
                    const tree = parseLatexExpr(lhs, i + 1);
                    if (tree.t === 'name') name = tree.n;
                }
            }
            statements.push({ name, tree: parseLatexExpr(rhs, i + 1), line: i + 1 });
        });
    });
    return statements;
}

// ---------- formulas ----------

export const LANGUAGES = ['python', 'latex'];
const PARSERS = { python: parsePython, latex: parseLatex };
const formulaCache = new Map();

/**
 * Reads a formula once: { evaluate(vars) -> (x -> y), names, error }.
 * The result is the variable `y` if a line sets it, else the last line.
 */
export function compileFormula(code, lang = 'python') {
    const key = `${lang}\u0000${code}`;
    if (formulaCache.has(key)) return formulaCache.get(key);
    let result;
    try {
        const parse = PARSERS[lang];
        if (!parse) throw new FormulaError(`unknown language: ${lang} (${LANGUAGES.join(', ')})`);
        const statements = parse(code);
        if (!statements.length) throw new FormulaError('no formula');
        const steps = statements.map(s => ({ name: s.name, run: compileNode(s.tree), line: s.line }));
        const outIndex = (() => {
            for (let i = steps.length - 1; i >= 0; i--) if (steps[i].name === 'y') return i;
            return steps.length - 1;
        })();
        const names = new Set();
        statements.forEach(s => namesIn(s.tree, names));
        statements.forEach(s => s.name && names.delete(s.name));
        names.delete('x');
        Object.keys(CONSTANTS).forEach(n => names.delete(n));
        result = {
            error: null,
            names: [...names],
            /** Runs every line on `env` (names set there): the last line's value. */
            exec(env) {
                let out = NaN;
                for (const step of steps) {
                    try {
                        out = step.run(env);
                    } catch (e) {
                        if (e instanceof FormulaError && e.line === undefined) e.line = step.line;
                        throw e;
                    }
                    if (step.name) env[step.name] = out;
                }
                return out;
            },
            evaluate(vars) {
                return (x) => {
                    const env = Object.assign(Object.create(null), vars, { x });
                    let out = NaN;
                    for (let i = 0; i <= outIndex; i++) {
                        const step = steps[i];
                        let v;
                        try {
                            v = step.run(env);
                        } catch (e) {
                            if (e instanceof FormulaError && e.line === undefined) e.line = step.line;
                            throw e;
                        }
                        if (step.name) env[step.name] = v;
                        if (i === outIndex) out = v;
                    }
                    return typeof out === 'number' ? out : Number(out);
                };
            },
        };
    } catch (e) {
        result = { error: e.line ? `line ${e.line}: ${e.message}` : e.message, names: [], evaluate: null, exec: null };
    }
    if (formulaCache.size > 500) formulaCache.clear();
    formulaCache.set(key, result);
    return result;
}

// ---------- plots ----------
//
// A plot is a frame (axes, ranges, labels) holding layers, one per
// ".kind key:value …" line of its body, followed by that layer's formula
// or data rows:
//   curve       y = f(x)
//   fill        the area between y = f(x) and y0 (default 0), from:a to:b
//   parametric  x = f(t), y = g(t), from:… to:… (default 0 to 2π)
//   vline hline point text   markers at values (x:mu, y:…, label:…)
//   points line             data: a CSV's columns (data:{data/run.csv} x:step y:loss yerr:std)
//                           or rows written in the body ("1, 0.5")
//   hist        a column of data, or samples of a formula (samples:2000 seed:1),
//               in bins:30 (density:yes: area 1)
//   bar         categories (or numbers) and values, from data or rows
//   heatmap contour quiver  z = f(x, y) as colours / level lines; u, v as arrows

export const LAYER_KINDS = ['curve', 'fill', 'parametric', 'vline', 'hline', 'point', 'text', 'points', 'line', 'hist', 'bar', 'heatmap', 'contour', 'quiver'];
const GRID_KINDS = new Set(['heatmap', 'contour', 'quiver']);
const LINE_KINDS = new Set(['curve', 'parametric', 'line', 'contour', 'vline', 'hline']);
export const PALETTE = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2'];

const num = (v, d) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? d : Number(v));
const isSet = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function parseLayerParams(text) {
    const out = {};
    for (const [, k, v] of String(text || '').matchAll(/([A-Za-z]+):("(?:[^"\\]|\\.)*"|\{[^}]*\}|\S+)/g)) {
        // inside quotes only \" and \\ are escapes (as in .gl): "$\mu$" keeps its backslash
        let value = v.startsWith('"') ? v.slice(1, -1).replace(/\\(["\\])/g, '$1') : v;
        if (value.startsWith('{') && value.endsWith('}')) value = value.slice(1, -1);
        out[k] = value;
    }
    return out;
}

/** A plot's body as layers: [{ kind, code, lang, line, ...params }]. */
export function parseLayers(text, lang = 'python') {
    const layers = [];
    let current = null;
    String(text || '').split('\n').forEach((raw, i) => {
        const m = raw.match(/^\s*\.([a-z]+)\b(.*)$/);
        if (m && LAYER_KINDS.includes(m[1])) {
            current = { lang, ...parseLayerParams(m[2]), kind: m[1], code: '', line: i + 1 };
            layers.push(current);
            return;
        }
        if (!current) {
            if (!raw.trim() || raw.trim().startsWith('#')) return; // comments before the first layer
            current = { kind: 'curve', code: '', lang, line: i + 1 };
            layers.push(current);
        }
        current.code += (current.code ? '\n' : '') + raw;
    });
    const needsCode = (l) => ['curve', 'fill', 'parametric', 'heatmap', 'contour', 'quiver'].includes(l.kind);
    return layers.filter(l => !needsCode(l) || l.code.trim());
}

/** The curves only (older callers). */
export function parseCurves(text, lang = 'python') {
    return parseLayers(text, lang).filter(l => l.kind === 'curve');
}

/** Margins around a plot's drawing area (labels, ticks, colour bar), in pixels. */
export function plotLayout(spec) {
    const fs = num(spec.fontSize, 24);
    const bar = (spec.layers || []).some(l => l.kind === 'heatmap' && l.colorbar !== 'no');
    // axes:none — only the drawing; axes:zero — axes through the origin, numbers next to them
    const bare = spec.axes === 'none' || spec.axes === 'zero';
    const left = (bare ? fs * 0.5 : fs * 3.4) + (spec.ylabel ? fs * 1.6 : 0);
    const bottom = (bare ? fs * 0.5 : fs * 2) + (spec.xlabel ? fs * 1.6 : 0);
    const top = fs * (bare ? 0.5 : 0.8) + (spec.title ? fs * 1.8 : 0);
    const right = fs * (bare ? 0.5 : 1.2) + (bar ? fs * 4.4 : 0);
    const w = Math.max(10, num(spec.width, 800) - left - right);
    const h = Math.max(10, num(spec.height, 500) - top - bottom);
    return { left, top, right, bottom, w, h, fs, bar };
}

// ---------- evaluating layers ----------

class LayerError extends Error {}

/** A formula of a layer, checked: its compiled form, or a LayerError naming what's wrong. */
function formulaOf(layer, coords, vars) {
    const f = compileFormula(layer.code || '', layer.lang || 'python');
    if (f.error) throw new LayerError(f.error);
    const missing = f.names.filter(n => !coords.includes(n) && !(n in vars) && !(n in CONSTANTS));
    if (missing.length) throw new LayerError(`unknown name${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}${hintFor(missing[0], vars) || ' (a slider sets one; or Project settings → Variables)'}`);
    return f;
}

/** A parameter that may be a formula (x:mu, from:a-1, or with an "=": "=a-1"): its number, else `fallback`. */
function paramValue(layer, key, vars, fallback) {
    const v = typeof layer[key] === 'string' ? layer[key].replace(/^\s*=\s*/, '') : layer[key];
    if (v === undefined || v === '') return fallback;
    if (isSet(v)) return Number(v);
    const f = compileFormula(String(v), layer.lang || 'python');
    if (f.error) throw new LayerError(`${key}: ${f.error}`);
    const missing = f.names.filter(n => !(n in vars) && !(n in CONSTANTS));
    if (missing.length) throw new LayerError(`${key}: unknown name ${missing.join(', ')}`);
    return Number(f.exec(Object.assign(Object.create(null), vars)));
}

// Settings of a layer that are numbers: each may be a formula of the
// variables ("=10*n"); the whole-number ones are rounded to the nearest
// (floor(…), ceil(…) for something else).
const WHOLE_LAYER_KEYS = new Set(['samples', 'seed', 'bins', 'grid', 'resolution', 'levels']);
export const NUMERIC_LAYER_KEYS = new Set([...WHOLE_LAYER_KEYS, 'width', 'opacity', 'size', 'barwidth', 'offset', 'scale', 'zmin', 'zmax']);

/**
 * Whether a layer is shown for these values: not hidden:yes, its `visible`
 * condition (if any) holds, and a group's value is among those `show`
 * picks (show:"=pick" a choice, or show:"adam, sgd"; `allGroups`: ignored).
 * Throws LayerError on a bad condition.
 */
function layerShown(layer, vars, allGroups = false) {
    if (layer.hidden === 'yes') return false;
    const show = layer.show === undefined || layer.show === null ? '' : String(layer.show).trim();
    if (show && layer.groupValue !== undefined && !allGroups) {
        let picked;
        if (show.startsWith('=')) {
            const f = compileFormula(show.slice(1), 'python');
            if (f.error) throw new LayerError(`show: ${f.error}`);
            const missing = f.names.filter(n => !(n in vars) && !(n in CONSTANTS));
            if (missing.length) throw new LayerError(`show: unknown name ${missing.join(', ')}`);
            picked = f.exec(Object.assign(Object.create(null), vars));
        } else picked = show.split(',');
        if (!(Array.isArray(picked) ? picked : [picked]).some(p => String(p).trim() === layer.groupValue)) return false;
    }
    const cond = typeof layer.visible === 'string' ? layer.visible.replace(/^\s*=\s*/, '').trim() : '';
    if (!cond) return true;
    const f = compileFormula(cond, 'python'); // a condition is Python (texts, ==, in) whatever the layer's language
    if (f.error) throw new LayerError(`visible: ${f.error}`);
    const missing = f.names.filter(n => !(n in vars) && !(n in CONSTANTS));
    if (missing.length) throw new LayerError(`visible: unknown name ${missing.join(', ')}`);
    return Boolean(f.exec(Object.assign(Object.create(null), vars)));
}

/** Which layers of a plot are shown for these values (the legend follows it). */
export function shownLayers(spec, vars) {
    return (expandPlot(spec, vars).layers || []).map(l => { try { return layerShown(l, vars || {}); } catch (e) { return true; } });
}

// the columns of a data layer: a name, a number, or "=" and a formula giving one (y:"=opt", a choice of the header)
const COLUMN_KEYS = { points: ['x', 'y', 'yerr'], line: ['x', 'y'], bar: ['x', 'y'], hist: ['column'] };

/** A layer with its number settings worked out for these values (formulas evaluated, whole numbers rounded). */
function resolveLayer(layer, vars) {
    let out = layer;
    // a colour given by a formula (color:"=runcol['adam']", color:"=cmap(err, 0, 1)")
    if (typeof layer.color === 'string' && layer.color.trim().startsWith('=')) {
        const f = compileFormula(layer.color.trim().slice(1), 'python');
        if (f.error) throw new LayerError(`color: ${f.error}`);
        const missing = f.names.filter(n => !(n in vars) && !(n in CONSTANTS));
        if (missing.length) throw new LayerError(`color: unknown name ${missing.join(', ')}`);
        out = { ...layer, color: cssColor(f.exec(Object.assign(Object.create(null), vars))) };
    }
    for (const key of COLUMN_KEYS[layer.kind] || []) {
        const v = layer[key];
        if (typeof v !== 'string' || !v.trim().startsWith('=')) continue;
        const f = compileFormula(v.trim().slice(1), 'python');
        if (f.error) throw new LayerError(`${key}: ${f.error}`);
        const missing = f.names.filter(n => !(n in vars) && !(n in CONSTANTS));
        if (missing.length) throw new LayerError(`${key}: unknown name ${missing.join(', ')}`);
        const got = f.exec(Object.assign(Object.create(null), vars));
        if (out === layer) out = { ...layer };
        out[key] = Array.isArray(got) ? String(got[0] ?? '') : String(got);
    }
    for (const key of NUMERIC_LAYER_KEYS) {
        const v = layer[key];
        if (v === undefined || v === '' || (isSet(v) && !WHOLE_LAYER_KEYS.has(key))) continue;
        let n = paramValue(layer, key, vars, NaN);
        if (!Number.isFinite(n)) throw new LayerError(`${key}: not a number`);
        if (WHOLE_LAYER_KEYS.has(key)) n = Math.round(n);
        if (out === layer) out = { ...layer };
        out[key] = n;
    }
    return out;
}

/** Rows of a data layer: its file's (layer.table, given by the page) or the rows in its body. */
function tableOf(layer) {
    if (layer.tableError) throw new LayerError(layer.tableError);
    if (layer.table && Array.isArray(layer.table.rows)) return layer.table;
    if (layer.data) throw new LayerError(`${layer.data}: not read yet`);
    const lines = String(layer.code || '').split('\n').map(l => l.replace(/#.*$/, '').trim()).filter(Boolean);
    const split = (l) => (/[,;\t]/.test(l) ? l.split(/\s*[,;\t]\s*/) : l.split(/\s+/));
    const rows = lines.map(split);
    if (!rows.length) return { header: null, rows: [] };
    const numeric = (c) => c !== '' && Number.isFinite(Number(c));
    // a header: a first row of names only (a row like "Adam, 3" is data)
    const header = rows.length > 1 && rows[0].every(c => !numeric(c)) && rows[1].some(numeric) ? rows.shift() : null;
    return { header, rows };
}

/** A column of a table by name (the header) or number (from 1). */
function columnOf(table, which, fallback) {
    let i = fallback;
    if (which !== undefined && which !== '') {
        if (isSet(which)) i = Number(which) - 1;
        else {
            i = (table.header || []).findIndex(h => String(h).trim() === String(which).trim());
            if (i < 0) throw new LayerError(`no column “${which}”${table.header ? ` (columns: ${table.header.join(', ')})` : ''}`);
        }
    }
    return table.rows.map(r => r[i]);
}

const numbers = (col) => col.map(v => (v === undefined || v === '' ? NaN : Number(v)));

/** Grows an extent { x: [lo, hi], y: [lo, hi] } with a point. */
function grow(ext, axis, v) {
    if (!Number.isFinite(v)) return;
    const e = ext[axis];
    if (v < e[0]) e[0] = v;
    if (v > e[1]) e[1] = v;
}

function sampleXs(xr, n, log) {
    const out = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n;
        out.push(log ? Math.pow(10, Math.log10(xr[0]) + (Math.log10(xr[1]) - Math.log10(xr[0])) * t) : xr[0] + (xr[1] - xr[0]) * t);
    }
    return out;
}

function evalPointsLayer(layer, vars, ext) {
    const table = tableOf(layer);
    const ys = numbers(columnOf(table, layer.y, table.rows[0] && table.rows[0].length > 1 ? 1 : 0));
    const xs = table.rows[0] && table.rows[0].length > 1 ? numbers(columnOf(table, layer.x, 0)) : ys.map((_, i) => i + 1);
    const err = layer.yerr ? numbers(columnOf(table, layer.yerr, 2)) : null;
    xs.forEach((x, i) => {
        grow(ext, 'x', x);
        grow(ext, 'y', ys[i] - (err ? err[i] || 0 : 0));
        grow(ext, 'y', ys[i] + (err ? err[i] || 0 : 0));
    });
    return { xs, ys, err };
}

/** First pass: layers that don't need the x range (data, markers, samples). */
function evalFirst(layer, vars, ext, spec) {
    switch (layer.kind) {
        case 'points':
        case 'line':
            return evalPointsLayer(layer, vars, ext);
        case 'vline': {
            const x = paramValue(layer, 'x', vars, NaN);
            grow(ext, 'x', x);
            return { x };
        }
        case 'hline': {
            const y = paramValue(layer, 'y', vars, NaN);
            grow(ext, 'y', y);
            return { y };
        }
        case 'point':
        case 'text': {
            const x = paramValue(layer, 'x', vars, NaN);
            const y = paramValue(layer, 'y', vars, NaN);
            grow(ext, 'x', x);
            grow(ext, 'y', y);
            return { x, y };
        }
        case 'parametric': {
            const f = formulaOf(layer, ['t'], vars);
            const t0 = paramValue(layer, 'from', vars, 0);
            const t1 = paramValue(layer, 'to', vars, 2 * Math.PI);
            const n = Math.max(20, Math.min(5000, num(layer.samples, num(spec.samples, 400))));
            const pts = [];
            for (let i = 0; i <= n; i++) {
                const env = Object.assign(Object.create(null), vars, { t: t0 + (t1 - t0) * i / n });
                f.exec(env);
                if (!('x' in env) || !('y' in env)) throw new LayerError('a parametric curve sets x = … and y = … (in t)');
                pts.push([Number(env.x), Number(env.y)]);
                grow(ext, 'x', Number(env.x));
                grow(ext, 'y', Number(env.y));
            }
            return { pts };
        }
        case 'hist': {
            let values;
            // rows of numbers (a file, or written in the body), else samples of a formula
            const inline = !layer.data && !layer.table ? tableOf(layer) : null;
            const allNumbers = inline && inline.rows.length && inline.rows.every(r => r.every(c => isSet(c)));
            if (layer.samples !== undefined || (inline && !allNumbers)) {
                const f = formulaOf(layer, ['i'], vars);
                const n = Math.max(1, Math.min(200000, Math.round(num(layer.samples, 1000))));
                values = seeded(num(layer.seed, 1), () => {
                    const out = new Array(n);
                    for (let i = 0; i < n; i++) out[i] = Number(f.exec(Object.assign(Object.create(null), vars, { i })));
                    return out;
                });
            } else {
                const table = tableOf(layer);
                values = numbers(columnOf(table, layer.column, 0));
            }
            values = values.filter(Number.isFinite);
            if (!values.length) throw new LayerError('no values to count');
            let lo = Infinity;
            let hi = -Infinity;
            values.forEach(v => { if (v < lo) lo = v; if (v > hi) hi = v; });
            return { values, lo, hi };
        }
        case 'heatmap':
        case 'contour':
        case 'quiver':
            // computed by a script: their extent counts for the ranges
            if (layer.gridData && layer.gridData.extent) {
                const [x0, x1, y0, y1] = layer.gridData.extent;
                grow(ext, 'x', x0); grow(ext, 'x', x1); grow(ext, 'y', y0); grow(ext, 'y', y1);
            }
            if (layer.arrowsData) layer.arrowsData.forEach(([x, y]) => { grow(ext, 'x', x); grow(ext, 'y', y); });
            return {};
        case 'bar': {
            const table = tableOf(layer);
            const two = table.rows[0] && table.rows[0].length > 1;
            const ys = numbers(columnOf(table, layer.y, two ? 1 : 0));
            const keys = two ? columnOf(table, layer.x, 0).map(k => String(k ?? '').trim()) : ys.map((_, i) => String(i + 1));
            const categorical = keys.some(k => !isSet(k));
            ys.forEach(y => { grow(ext, 'y', y); grow(ext, 'y', 0); });
            if (!categorical) keys.forEach(k => grow(ext, 'x', Number(k)));
            return { keys, ys, categorical };
        }
        default:
            return null;
    }
}

/** Second pass: layers sampled over the x range (curves, fills, histogram bins). */
function evalSecond(layer, first, vars, ext, xr, spec, frozen) {
    const n = Math.max(20, Math.min(4000, num(layer.samples, num(spec.samples, 400))));
    if (layer.kind === 'fill' && layer.table) {
        // computed by a script: rows of x, top, bottom
        const top = [];
        const bottom = [];
        layer.table.rows.forEach(([x, y1, y2]) => {
            top.push([Number(x), Number(y1)]);
            bottom.push([Number(x), Number(y2 ?? 0)]);
            grow(ext, 'y', Number(y1));
            grow(ext, 'y', Number(y2 ?? 0));
        });
        return { pts: top, bottom };
    }
    if (layer.kind === 'curve' || layer.kind === 'fill') {
        const f = formulaOf(layer, ['x'], vars);
        const a = layer.kind === 'fill' ? paramValue(layer, 'from', vars, xr[0]) : xr[0];
        const b = layer.kind === 'fill' ? paramValue(layer, 'to', vars, xr[1]) : xr[1];
        const lo = Math.max(Math.min(a, b), xr[0]);
        const hi = Math.min(Math.max(a, b), xr[1]);
        const top = [];
        const bottom = [];
        if (hi > lo) {
            sampleXs([lo, hi], n, spec.xscale === 'log' && lo > 0).forEach(x => {
                const env = Object.assign(Object.create(null), vars, { x });
                const last = f.exec(env);
                const y = Number('y' in env ? env.y : last);
                top.push([x, y]);
                grow(ext, 'y', y);
                if (layer.kind === 'fill') {
                    const y0 = Number('y0' in env ? env.y0 : 0);
                    bottom.push([x, y0]);
                    grow(ext, 'y', y0);
                }
            });
        }
        return { pts: top, bottom };
    }
    if (layer.kind === 'hist') {
        const bins = Math.max(1, Math.min(500, Math.round(num(layer.bins, 30))));
        const fixedRange = isSet(spec.xmin) && isSet(spec.xmax);
        const from = paramValue(layer, 'from', vars, fixedRange || frozen ? xr[0] : first.lo);
        const to = paramValue(layer, 'to', vars, fixedRange || frozen ? xr[1] : (first.hi > first.lo ? first.hi : first.lo + 1));
        const width = (to - from) / bins;
        const counts = new Array(bins).fill(0);
        first.values.forEach(v => {
            if (v < from || v > to) return;
            counts[Math.min(bins - 1, Math.floor((v - from) / width))] += 1;
        });
        const density = layer.density === 'yes';
        const total = counts.reduce((a, c) => a + c, 0) || 1; // the samples in the range (area 1, as numpy)
        const heights = counts.map(c => (density ? c / (total * width) : c));
        heights.forEach(hh => grow(ext, 'y', hh));
        grow(ext, 'y', 0);
        return { from, width, heights };
    }
    return first;
}

/** Third pass: layers over the x × y area (heatmap, contour, quiver). */
// ---------- results kept: a drawing asks for the same ones several times ----------
// (the ranges, then the plot; the canvas and its thumbnail; the slide
// shown again): a script run or a grid computed again only when its
// inputs changed. Both are pure: a script's draws are seeded.

/** A map that forgets the oldest entries past `size`. */
let keeping = true; // off: computed every time (core/caches.js, the editor's switch)

/** Results kept or not (the editor's caches switch, core/caches.js). */
export function keepResults(on) {
    keeping = Boolean(on);
}

function keptResults(size) {
    const map = new Map();
    return (key, compute) => {
        if (!keeping) return compute();
        if (map.has(key)) {
            const got = map.get(key);
            map.delete(key); map.set(key, got); // used last: kept longest
            return got;
        }
        const value = compute();
        map.set(key, value);
        if (map.size > size) map.delete(map.keys().next().value);
        return value;
    };
}
const keptGrids = keptResults(48);
const keptScripts = keptResults(48);
const keptDrawings = keptResults(64);
const keptRanges = keptResults(64);
const keptErrors = keptResults(64);

// numbers JSON would write as null (NaN, ±Infinity): written apart, or a NaN and a null would share a key
const exactNumbers = (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? `#${v}` : v);

/** A key of `parts` (vars included: a value changed, another key), or null (can't be written: not kept). */
function resultKey(parts) {
    try { return JSON.stringify(parts, exactNumbers); } catch (e) { return null; }
}

/**
 * A drawing's key: its settings and values, and what it reads besides them
 * (the theme's colours, the script languages loaded). Anything else a
 * drawing comes to read must be added here, or it would be shown stale.
 */
function drawingKey(kind, spec, vars) {
    return resultKey([kind, spec, vars || {}, THEME, Object.keys(SCRIPT_LANGUAGES)]);
}

function evalGrid(layer, vars, xr, yr, L) {
    if (layer.arrowsData || layer.gridData) return computeGrid(layer, vars, xr, yr, L); // given: nothing to compute
    const key = resultKey([layer, vars, xr, yr, L.w, L.h]);
    return key === null ? computeGrid(layer, vars, xr, yr, L) : keptGrids(key, () => computeGrid(layer, vars, xr, yr, L));
}

function computeGrid(layer, vars, xr, yr, L) {
    // computed by a script: the values on a grid over `extent`, or the arrows
    if (layer.arrowsData) {
        const n = layer.arrowsData.length;
        const nx = Math.max(2, Math.round(Math.sqrt(n * L.w / L.h)));
        return { arrows: layer.arrowsData, nx, ny: Math.max(2, Math.round(n / nx)) };
    }
    if (layer.gridData) {
        const g = layer.gridData;
        let lo = Infinity;
        let hi = -Infinity;
        g.z.forEach(v => { if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } });
        // a heatmap's values are cells; contour lines go through the points
        return { z: g.z, cols: g.cols, rows: g.rows, nx: layer.kind === 'contour' ? g.cols - 1 : g.cols, ny: layer.kind === 'contour' ? g.rows - 1 : g.rows, lo, hi, extent: g.extent };
    }
    const f = formulaOf(layer, ['x', 'y'], vars);
    const aspect = L.h / L.w;
    if (layer.kind === 'quiver') {
        const nx = Math.max(2, Math.min(60, Math.round(num(layer.grid, 16))));
        const ny = Math.max(2, Math.round(nx * aspect));
        const arrows = [];
        for (let j = 0; j < ny; j++) {
            for (let i = 0; i < nx; i++) {
                const x = xr[0] + (xr[1] - xr[0]) * (i + 0.5) / nx;
                const y = yr[0] + (yr[1] - yr[0]) * (j + 0.5) / ny;
                const env = Object.assign(Object.create(null), vars, { x, y });
                f.exec(env);
                if (!('u' in env) || !('v' in env)) throw new LayerError('arrows set u = … and v = … (in x and y)');
                arrows.push([x, y, Number(env.u), Number(env.v)]);
            }
        }
        return { arrows, nx, ny };
    }
    const nx = Math.max(4, Math.min(400, Math.round(num(layer.resolution, layer.kind === 'contour' ? 100 : 120))));
    const ny = Math.max(4, Math.round(nx * aspect));
    // heatmap: cell centres; contour: the corners of the cells
    const corners = layer.kind === 'contour';
    const cols = corners ? nx + 1 : nx;
    const rows = corners ? ny + 1 : ny;
    const z = new Float64Array(cols * rows);
    let lo = Infinity;
    let hi = -Infinity;
    for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
            const x = xr[0] + (xr[1] - xr[0]) * (corners ? i / nx : (i + 0.5) / nx);
            const y = yr[0] + (yr[1] - yr[0]) * (corners ? j / ny : (j + 0.5) / ny);
            const env = Object.assign(Object.create(null), vars, { x, y });
            const last = f.exec(env);
            const v = Number('z' in env ? env.z : last);
            z[j * cols + i] = v;
            if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
        }
    }
    return { z, cols, rows, nx, ny, lo, hi };
}

/** The range of an axis: what the plot sets, else frozen (found once), else from the layers. */
function axisRange(min, max, frozen, ext, log, fallback) {
    let lo = isSet(min) ? Number(min) : null;
    let hi = isSet(max) ? Number(max) : null;
    if (lo !== null && hi !== null && hi > lo) return [lo, hi];
    let a = frozen ? frozen[0] : ext[0];
    let b = frozen ? frozen[1] : ext[1];
    if (!Number.isFinite(a) || !Number.isFinite(b)) [a, b] = fallback;
    if (log) {
        a = Math.max(a, 1e-12);
        b = Math.max(b, a * 10);
    }
    if (!frozen) {
        if (b - a < 1e-12) { a -= 1; b += 1; }
        if (log) { a /= 1.3; b *= 1.3; } else { const pad = (b - a) * 0.06; a -= pad; b += pad; }
    }
    return [lo !== null ? lo : a, hi !== null ? hi : b];
}

/**
 * Everything a plot shows, computed for these variables: { xr, yr, results,
 * categories, z }. `frozen` ({ x, y, z }) keeps ranges found once (at the
 * starting values) so the axes don't jump while a slider moves.
 */
function evaluatePlot(spec0, vars, frozen = null, { allGroups = false } = {}) {
    // axis ranges that are formulas of the variables (xmin:"=mu-3")
    const notes = [];
    const spec = { ...spec0 };
    ['xmin', 'xmax', 'ymin', 'ymax'].forEach(key => {
        const v = spec[key];
        if (v === undefined || v === null || v === '' || isSet(v)) return;
        try { spec[key] = paramValue({ [key]: String(v), lang: 'python' }, key, vars, ''); } catch (e) { spec[key] = ''; notes.push(e.message); }
    });
    // limits given the wrong way round (ylim(800, 240)): drawn the right way, and said so
    ['x', 'y'].forEach(a => {
        const lo = spec[`${a}min`];
        const hi = spec[`${a}max`];
        if (!isSet(lo) || !isSet(hi) || !(Number(lo) > Number(hi))) return;
        spec[`${a}min`] = hi;
        spec[`${a}max`] = lo;
        notes.push(`${a}min > ${a}max: swapped (give the lower value first)`);
    });
    const L = plotLayout(spec);
    const ext = { x: [Infinity, -Infinity], y: [Infinity, -Infinity] };
    const results = (spec.layers || []).map(() => ({}));
    const fail = (i, e) => { results[i] = { error: e instanceof LayerError || e instanceof FormulaError ? (e.line ? `line ${e.line}: ${e.message}` : e.message) : String(e.message || e) }; };
    // number settings that are formulas, and visibility conditions, for these values
    const layers = (spec.layers || []).map((layer, i) => {
        try {
            if (!layerShown(layer, vars, allGroups)) { results[i] = { hidden: true }; return layer; }
            return resolveLayer(layer, vars);
        } catch (e) { fail(i, e); return layer; }
    });
    layers.forEach((layer, i) => {
        if (results[i].hidden || results[i].error) return;
        try {
            results[i] = evalFirst(layer, vars, ext, spec) || {};
        } catch (e) { fail(i, e); }
    });
    // a categorical axis: the bars' keys
    let categories = null;
    layers.forEach((layer, i) => {
        const r = results[i];
        if (layer.kind === 'bar' && r.categorical && !categories) categories = r.keys;
    });
    if (categories) { grow(ext, 'x', -0.5); grow(ext, 'x', categories.length - 0.5); }
    layers.forEach((layer, i) => {
        if (layer.kind === 'hist' && results[i].values) { grow(ext, 'x', results[i].lo); grow(ext, 'x', results[i].hi); }
    });
    const xlog = spec.xscale === 'log';
    const ylog = spec.yscale === 'log';
    let xr = axisRange(spec.xmin, spec.xmax, frozen && frozen.x, ext.x, xlog, xlog ? [0.1, 10] : [-5, 5]);
    const xBelowZero = xlog && !(xr[0] > 0);
    if (xBelowZero) xr = xr[1] > 0 ? [xr[1] / 1000, xr[1]] : [0.1, 10];
    layers.forEach((layer, i) => {
        if (results[i].error || results[i].hidden || GRID_KINDS.has(layer.kind)) return;
        try {
            results[i] = evalSecond(layer, results[i], vars, ext, xr, spec, frozen) || results[i];
        } catch (e) { fail(i, e); }
    });
    let yr = axisRange(spec.ymin, spec.ymax, frozen && frozen.y, ext.y, ylog, ylog ? [0.1, 10] : [-1, 1]);
    // a log axis over 0 or negatives: from a thousandth of its end (or 0.1 to 10)
    const positive = (r) => (r[0] > 0 ? r : r[1] > 0 ? [r[1] / 1000, r[1]] : [0.1, 10]);
    if (xBelowZero) notes.push('log x axis: values above 0 only');
    if (ylog && !(yr[0] > 0)) notes.push('log y axis: values above 0 only');
    if (ylog) yr = positive(yr);
    // bars and histograms stand on 0
    const fromZero = layers.some((l, i) => (l.kind === 'bar' || l.kind === 'hist') && !results[i].error);
    if (fromZero && !frozen && !isSet(spec.ymin) && !ylog && ext.y[0] >= 0) yr = [0, yr[1]];
    if (spec.aspect === 'equal' && !xlog && !ylog) {
        const ux = (xr[1] - xr[0]) / L.w;
        const uy = (yr[1] - yr[0]) / L.h;
        if (ux > uy) { const c = (yr[0] + yr[1]) / 2; const half = ux * L.h / 2; yr = [c - half, c + half]; }
        else { const c = (xr[0] + xr[1]) / 2; const half = uy * L.w / 2; xr = [c - half, c + half]; }
    }
    const z = {};
    layers.forEach((layer, i) => {
        if (!GRID_KINDS.has(layer.kind) || results[i].hidden || results[i].error) return;
        try {
            const r = { ...evalGrid(layer, vars, xr, yr, L) }; // kept: its own zr below
            results[i] = r;
            if (layer.kind !== 'quiver') {
                const zr = [isSet(layer.zmin) ? Number(layer.zmin) : (frozen && frozen.z && frozen.z[i] ? frozen.z[i][0] : r.lo),
                    isSet(layer.zmax) ? Number(layer.zmax) : (frozen && frozen.z && frozen.z[i] ? frozen.z[i][1] : r.hi)];
                if (!(zr[1] > zr[0])) zr[1] = zr[0] + 1;
                r.zr = zr;
                z[i] = zr;
            }
        } catch (e) { fail(i, e); }
    });
    return { xr, yr, results, categories, z, L, notes, layers };
}

/** Each layer's error for these variables ('' when it draws): what the layer cards show. */
export function plotErrors(spec, vars, frozen = null) {
    // the layer cards ask each time the panel is drawn (a click): kept, a copy given
    const key = drawingKey('errors', [spec, frozen], vars);
    return (key === null ? plotErrorsNow(spec, vars, frozen) : keptErrors(key, () => plotErrorsNow(spec, vars, frozen))).slice();
}

function plotErrorsNow(spec, vars, frozen) {
    const ex = expandPlot(spec, vars);
    const results = evaluatePlot(ex, vars || {}, frozen).results;
    if (spec.script !== undefined || !(ex.layers || []).some(l => l.groupOf !== undefined)) return results.map(r => (r && r.error) || '');
    // a layer split by group: its first error
    const out = (spec.layers || []).map(() => '');
    ex.layers.forEach((l, k) => { const e = results[k] && results[k].error; if (e && !out[l.groupOf]) out[l.groupOf] = e; });
    return out;
}

// ---------- plots written as scripts (lang:matplotlib, core/mplEngine.js) ----------

const SCRIPT_LANGUAGES = {};

/** A language whose plots are a script: `run(code, vars)` -> { layers, settings }. */
export function registerScriptLanguage(name, run) {
    SCRIPT_LANGUAGES[name] = run;
}

export function isScriptLanguage(name) {
    return Boolean(SCRIPT_LANGUAGES[name]);
}

/** A plot written as a script, as layers and settings for these values (its error in scriptError). */
export function expandPlot(spec, vars) {
    if (!spec || spec.script === undefined || !SCRIPT_LANGUAGES[spec.lang]) return expandGroups(spec, vars);
    try {
        const run = () => SCRIPT_LANGUAGES[spec.lang](spec.script, vars || {});
        const key = resultKey([spec.lang, spec.script, vars || {}]);
        const { layers, settings } = key === null ? run() : keptScripts(key, run);
        const set = Object.fromEntries(Object.entries(settings || {}).filter(([, v]) => v !== undefined && v !== null));
        return expandGroups({ ...spec, ...set, layers }, vars);
    } catch (e) {
        return { ...spec, layers: [], scriptError: e.line ? `line ${e.line}: ${e.message}` : e.message };
    }
}

// ---------- long-format data: a layer per value of a column (group:run) ----------

function columnIndex(table, which) {
    if (isSet(which)) return Number(which) - 1;
    const i = (table.header || []).findIndex(h => String(h).trim() === String(which).trim());
    if (i < 0) throw new LayerError(`group: no column “${which}”${table.header ? ` (columns: ${table.header.join(', ')})` : ''}`);
    return i;
}

/**
 * A data layer with group:<column> (a CSV in long format: run, step, loss)
 * becomes one layer per value of that column, in order: its rows, a colour
 * of its own, the value as its label (after the layer's label, if any);
 * x and y (a histogram's column) default to the other columns; colors:<a
 * colour key> gives each group its colour there. Each keeps
 * groupOf (the layer it came from) and groupValue (for show:).
 */
function expandGroups(spec, vars = {}) {
    if (!spec || !(spec.layers || []).some(l => l.group)) return spec;
    const layers = [];
    spec.layers.forEach((layer, i) => {
        if (!layer.group || !COLUMN_KEYS[layer.kind]) { layers.push({ ...layer, groupOf: i }); return; }
        let table;
        let gi;
        try {
            table = tableOf(layer);
            gi = columnIndex(table, layer.group);
        } catch (e) {
            layers.push({ ...layer, groupOf: i, ...(e instanceof LayerError && table ? { tableError: e.message } : {}) });
            return;
        }
        const key = (r) => String(r[gi] ?? '').trim();
        const values = [...new Set(table.rows.map(key))].filter(v => v !== '');
        const others = (table.rows[0] || []).map((_, k) => k).filter(k => k !== gi).map(k => String(k + 1));
        const defaults = layer.kind === 'hist' ? { column: others[0] } : { x: others[0], y: others[1] };
        values.forEach((v, k) => {
            const sub = { ...layer, groupOf: i, groupValue: v, table: { header: table.header, rows: table.rows.filter(r => key(r) === v) } };
            delete sub.data;
            delete sub.group;
            Object.entries(defaults).forEach(([name, col]) => { if ((sub[name] === undefined || sub[name] === '') && col !== undefined) sub[name] = col; });
            // colors:runcol (a colour key): each group its colour there, the same in every plot
            const keyed = layer.colors && vars ? vars[`${String(layer.colors).trim()}.${v}`] : undefined;
            sub.color = typeof keyed === 'string' ? cssColor(keyed) : layer.color && values.length === 1 ? layer.color : PALETTE[(i + k) % PALETTE.length];
            sub.label = layer.label ? `${layer.label} ${v}` : v;
            layers.push(sub);
        });
    });
    return { ...spec, layers };
}

/** Ranges found at these values, to keep while sliders move: { x, y, z }. */
export function autoRanges(spec, vars) {
    const compute = () => {
        // every group counted (show: picks some): the axes fit them all and don't jump
        const r = evaluatePlot(expandPlot(spec, vars), vars, null, { allGroups: true });
        return deepFreeze({ x: r.xr, y: r.yr, z: r.z }); // kept: shared, not to be changed
    };
    const key = drawingKey('ranges', spec, vars);
    return key === null ? compute() : keptRanges(key, compute);
}

function deepFreeze(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); }
    return o;
}

// ---------- drawing ----------

function niceStep(range, count) {
    const raw = range / Math.max(1, count);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}

const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

function piLabel(v) {
    const r = v / Math.PI;
    for (const d of [1, 2, 3, 4, 6]) {
        const n = Math.round(r * d);
        if (Math.abs(r * d - n) < 1e-6) {
            if (n === 0) return '0';
            const sign = n < 0 ? '−' : '';
            const a = Math.abs(n);
            return d === 1 ? `${sign}${a === 1 ? '' : a}π` : `${sign}${a === 1 ? '' : a}π/${d}`;
        }
    }
    return v.toFixed(2).replace(/^-/, '−');
}

/** Ticks of an axis: [{ v, text }]. */
function axisTicks(range, count, kind) {
    const [min, max] = range;
    if (!(max > min)) return [];
    if (kind === 'log') {
        const out = [];
        for (let k = Math.ceil(Math.log10(min) - 1e-9); k <= Math.floor(Math.log10(max) + 1e-9); k++) {
            out.push({ v: Math.pow(10, k), text: k >= 0 && k <= 3 ? String(Math.pow(10, k)) : `10${String(k).split('').map(c => SUPERSCRIPT[c]).join('')}` });
        }
        if (out.length >= 2) return out;
    }
    if (kind === 'pi') {
        const step = Math.PI * niceStep((max - min) / Math.PI, count);
        const candidates = [0.25, 0.5, 1, 2, 5, 10].map(k => k * Math.PI).filter(s => s >= step * 0.7);
        const s = candidates[0] || step;
        const out = [];
        for (let v = Math.ceil(min / s - 1e-9) * s; v <= max + s * 1e-9; v += s) out.push({ v, text: piLabel(v) });
        return out;
    }
    const step = niceStep(max - min, count);
    const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    const out = [];
    for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-9; v += step) {
        const val = Math.abs(v) < step * 1e-9 ? 0 : v;
        const a = Math.abs(val);
        const text = a !== 0 && (a >= 1e5 || a < 1e-3) ? val.toExponential(1) : val.toFixed(digits);
        out.push({ v: val, text: text.replace(/^-/, '−') });
    }
    return out;
}

const COLORMAPS = {
    viridis: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
    magma: ['#000004', '#1c1044', '#4f127b', '#812581', '#b5367a', '#e55964', '#fb8761', '#fec287', '#fcfdbf'],
    coolwarm: ['#3b4cc0', '#6889ee', '#9abbff', '#c9d7f0', '#edd1c2', '#f7a889', '#e26952', '#b40426'],
    blues: ['#f7fbff', '#c6dbef', '#6baed6', '#2171b5', '#08306b'],
    gray: ['#000000', '#ffffff'],
};
export const COLORMAP_NAMES = Object.keys(COLORMAPS);

function hexRgb(h) {
    return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
}

/** [r, g, b] of colour map `name` at t in 0..1. */
function colormap(name, t) {
    const stops = COLORMAPS[name] || COLORMAPS.viridis;
    const x = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(x));
    const a = hexRgb(stops[i]);
    const b = hexRgb(stops[i + 1]);
    const f = x - i;
    return a.map((c, k) => Math.round(c + (b[k] - c) * f));
}

/** A heatmap's colours as a PNG (needs a page: none in a plain script). */
function heatmapImage(r, cmap) {
    if (typeof document === 'undefined') return '';
    const canvas = document.createElement('canvas');
    canvas.width = r.cols;
    canvas.height = r.rows;
    const g = canvas.getContext('2d');
    if (!g) return '';
    const img = g.createImageData(r.cols, r.rows);
    for (let j = 0; j < r.rows; j++) {
        for (let i = 0; i < r.cols; i++) {
            const v = r.z[j * r.cols + i];
            const at = ((r.rows - 1 - j) * r.cols + i) * 4; // y goes up
            if (!Number.isFinite(v)) { img.data[at + 3] = 0; continue; }
            const [cr, cg, cb] = colormap(cmap, (v - r.zr[0]) / (r.zr[1] - r.zr[0]));
            img.data[at] = cr; img.data[at + 1] = cg; img.data[at + 2] = cb; img.data[at + 3] = 255;
        }
    }
    g.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
}

// marching squares: corner bits (v0 bottom-left, v1 bottom-right, v2 top-right, v3 top-left) -> edge pairs
const MS = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[0, 2]], [[0, 1], [2, 3]], [[1, 2]], [[1, 3]], [[0, 1]], [[3, 0]], []];

/** Level lines of a grid at `levels`: [[level, [[x1, y1, x2, y2], ...]], ...] in data units. */
function contourSegments(r, xr, yr, levels) {
    const dx = (xr[1] - xr[0]) / r.nx;
    const dy = (yr[1] - yr[0]) / r.ny;
    const at = (i, j) => r.z[j * r.cols + i];
    return levels.map(L => {
        const segs = [];
        for (let j = 0; j < r.ny; j++) {
            for (let i = 0; i < r.nx; i++) {
                const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
                if (v.some(c => !Number.isFinite(c))) continue;
                const idx = (v[0] > L ? 1 : 0) | (v[1] > L ? 2 : 0) | (v[2] > L ? 4 : 0) | (v[3] > L ? 8 : 0);
                if (!MS[idx].length) continue;
                const x0 = xr[0] + i * dx;
                const y0 = yr[0] + j * dy;
                const corner = [[x0, y0], [x0 + dx, y0], [x0 + dx, y0 + dy], [x0, y0 + dy]];
                const edge = (e) => {
                    const a = e;
                    const b = (e + 1) % 4;
                    const t = (L - v[a]) / ((v[b] - v[a]) || 1e-12);
                    return [corner[a][0] + (corner[b][0] - corner[a][0]) * t, corner[a][1] + (corner[b][1] - corner[a][1]) * t];
                };
                MS[idx].forEach(([e1, e2]) => { const p = edge(e1); const q = edge(e2); segs.push([p[0], p[1], q[0], q[1]]); });
            }
        }
        return [L, segs];
    });
}

/** Pieces of level lines chained into lines: [[x, y], ...] each (continuous strokes, smaller files). */
function chainSegments(segs) {
    const key = (x, y) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`;
    const ends = new Map();
    segs.forEach((s, i) => {
        [key(s[0], s[1]), key(s[2], s[3])].forEach(k => { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); });
    });
    const used = new Uint8Array(segs.length);
    const lines = [];
    const extend = (line, atEnd) => {
        for (;;) {
            const [x, y] = atEnd ? line[line.length - 1] : line[0];
            const next = (ends.get(key(x, y)) || []).find(i => !used[i]);
            if (next === undefined) return;
            used[next] = 1;
            const s = segs[next];
            const p = key(s[0], s[1]) === key(x, y) ? [s[2], s[3]] : [s[0], s[1]];
            if (atEnd) line.push(p); else line.unshift(p);
        }
    };
    segs.forEach((s, i) => {
        if (used[i]) return;
        used[i] = 1;
        const line = [[s[0], s[1]], [s[2], s[3]]];
        extend(line, true);
        extend(line, false);
        lines.push(line);
    });
    return lines;
}

const DASH = { dashed: (w) => `${w * 3} ${w * 2}`, dotted: (w) => `${w} ${w * 1.6}` };

/**
 * The plot as SVG for these variables. spec: { width, height, xmin, xmax,
 * ymin, ymax (empty: from the layers), xscale, yscale (log), xticks, yticks
 * (pi), aspect (equal), grid, fontSize, fontFamily, color, samples,
 * layers: [{ kind, code, lang, color, width, dash, opacity, …, table }],
 * auto: { x, y, z } (ranges found once, kept while sliders move) }.
 */
export function plotSvg(spec0, vars) {
    // the same drawing asked again (a click, the thumbnail, the slide shown again): its SVG kept
    const key = drawingKey('svg', spec0, vars);
    return key === null ? plotSvgNow(spec0, vars) : keptDrawings(key, () => plotSvgNow(spec0, vars));
}

function plotSvgNow(spec0, vars) {
    const spec = expandPlot(spec0, vars);
    const W = num(spec.width, 800);
    const H = num(spec.height, 500);
    const ev = evaluatePlot(spec, vars || {}, spec.auto || null);
    const { xr, yr, results, categories, L } = ev;
    const xlog = spec.xscale === 'log';
    const ylog = spec.yscale === 'log';
    const tx = (v) => (xlog ? Math.log10(v) : v);
    const ty = (v) => (ylog ? Math.log10(v) : v);
    const X = (x) => L.left + (tx(x) - tx(xr[0])) / (tx(xr[1]) - tx(xr[0])) * L.w;
    const Y = (y) => L.top + (1 - (ty(y) - ty(yr[0])) / (ty(yr[1]) - ty(yr[0]))) * L.h;
    const ok = (x, y) => Number.isFinite(x) && Number.isFinite(y) && (!xlog || x > 0) && (!ylog || y > 0);
    const colour = spec.color || '#0f172a';
    const font = esc(spec.fontFamily || 'sans-serif');
    const fs = L.fs * 0.8;
    const layers = ev.layers; // number settings worked out
    const colourOf = (layer, i) => layer.color || PALETTE[i % PALETTE.length];
    const parts = [];
    const xt = categories ? categories.map((c, i) => ({ v: i, text: c })) : axisTicks(xr, Math.max(2, Math.round(L.w / (L.fs * 5))), xlog ? 'log' : spec.xticks === 'pi' ? 'pi' : '');
    const yt = axisTicks(yr, Math.max(2, Math.round(L.h / (L.fs * 3))), ylog ? 'log' : spec.yticks === 'pi' ? 'pi' : '');
    if (spec.grid !== 'no' && spec.axes !== 'none') {
        const g = [];
        xt.forEach(t => { if (t.v >= xr[0] && t.v <= xr[1]) g.push(`M${X(t.v).toFixed(1)} ${L.top}V${L.top + L.h}`); });
        yt.forEach(t => g.push(`M${L.left} ${Y(t.v).toFixed(1)}H${L.left + L.w}`));
        parts.push(`<path d="${g.join('')}" stroke="${esc(colour)}" stroke-opacity="0.12" stroke-width="1" fill="none"/>`);
    }
    const body = [];        // drawn inside the clip
    const over = [];        // markers' labels: outside the clip
    const errors = [];
    const order = ['heatmap', 'fill', 'hist', 'bar', 'contour', 'curve', 'parametric', 'line', 'quiver', 'points', 'vline', 'hline', 'point', 'text'];
    const indices = layers.map((_, i) => i).sort((a, b) => order.indexOf(layers[a].kind) - order.indexOf(layers[b].kind));
    const polyline = (pts) => {
        let d = '';
        let pen = false;
        const far = (yr[1] - yr[0]) * 50;
        pts.forEach(([x, y]) => {
            if (!ok(x, y) || (!ylog && (y > yr[1] + far || y < yr[0] - far))) { pen = false; return; }
            d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
            pen = true;
        });
        return d;
    };
    const stroke = (layer, c, defaultWidth = 3) => {
        const w = num(layer.width, defaultWidth);
        const dash = DASH[layer.dash] ? ` stroke-dasharray="${DASH[layer.dash](w)}"` : '';
        return `fill="none" stroke="${esc(c)}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dash}`;
    };
    indices.forEach(i => {
        const layer = layers[i];
        const r = results[i] || {};
        const c = colourOf(layer, i);
        if (r.hidden) return;
        if (r.error) { errors.push(`${layers.length > 1 ? `${layer.kind} ${i + 1}: ` : ''}${r.error}`); return; }
        switch (layer.kind) {
            case 'curve':
            case 'parametric':
                body.push(`<path d="${polyline(r.pts || [])}" ${stroke(layer, c)}/>`);
                break;
            case 'fill': {
                // one region per run of points where both edges are defined
                // (fill_between(where=…) leaves gaps as NaN rows)
                const top = r.pts || [];
                const bottom = r.bottom || [];
                const clampY = (y) => Math.max(Math.min(y, yr[1] + (yr[1] - yr[0])), yr[0] - (yr[1] - yr[0]));
                const regions = [];
                let run = [];
                top.forEach((p, k) => {
                    const q = bottom[k];
                    if (q && ok(p[0], p[1]) && ok(q[0], q[1])) run.push(k);
                    else { if (run.length > 1) regions.push(run); run = []; }
                });
                if (run.length > 1) regions.push(run);
                const d = regions.map(ks => [...ks.map(k => top[k]), ...ks.slice().reverse().map(k => bottom[k])]
                    .map(([x, y], k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(clampY(y)).toFixed(1)}`).join('') + 'Z').join('');
                if (d) body.push(`<path d="${d}" fill="${esc(c)}" fill-opacity="${num(layer.opacity, 0.3)}" stroke="none"/>`);
                break;
            }
            case 'hist': {
                const rects = (r.heights || []).map((h, k) => {
                    const x0 = X(r.from + k * r.width);
                    const x1 = X(r.from + (k + 1) * r.width);
                    const y0 = Y(ylog ? Math.max(yr[0], 1e-12) : 0);
                    const y1 = Y(ylog ? Math.max(h, 1e-12) : h);
                    return h > 0 ? `<rect x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y0 - y1).toFixed(1)}"/>` : '';
                }).join('');
                body.push(`<g fill="${esc(c)}" fill-opacity="${num(layer.opacity, 0.55)}" stroke="${esc(c)}" stroke-opacity="0.9" stroke-width="1">${rects}</g>`);
                break;
            }
            case 'bar': {
                const width = num(layer.barwidth, 0.8);
                const offset = num(layer.offset, 0);
                const rects = (r.ys || []).map((y, k) => {
                    const at = r.categorical ? (categories ? categories.indexOf(r.keys[k]) : k) : Number(r.keys[k]);
                    if (!Number.isFinite(at) || at < 0 || !Number.isFinite(y)) return '';
                    const x0 = X(at + offset - width / 2);
                    const x1 = X(at + offset + width / 2);
                    const y0 = Y(0);
                    const y1 = Y(y);
                    return `<rect x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y0 - y1).toFixed(1)}"/>`;
                }).join('');
                body.push(`<g fill="${esc(c)}" fill-opacity="${num(layer.opacity, 0.85)}">${rects}</g>`);
                break;
            }
            case 'line':
                body.push(`<path d="${polyline((r.xs || []).map((x, k) => [x, r.ys[k]]))}" ${stroke(layer, c, 2.5)}/>`);
                if (layer.markers === 'yes') body.push(`<g fill="${esc(c)}">${(r.xs || []).map((x, k) => (ok(x, r.ys[k]) ? `<circle cx="${X(x).toFixed(1)}" cy="${Y(r.ys[k]).toFixed(1)}" r="${num(layer.size, 4)}"/>` : '')).join('')}</g>`);
                break;
            case 'points': {
                const size = num(layer.size, 5);
                const bars = r.err ? (r.xs || []).map((x, k) => {
                    const e = r.err[k];
                    if (!ok(x, r.ys[k]) || !Number.isFinite(e)) return '';
                    return `M${X(x).toFixed(1)} ${Y(r.ys[k] - e).toFixed(1)}V${Y(r.ys[k] + e).toFixed(1)}M${(X(x) - size).toFixed(1)} ${Y(r.ys[k] - e).toFixed(1)}h${size * 2}M${(X(x) - size).toFixed(1)} ${Y(r.ys[k] + e).toFixed(1)}h${size * 2}`;
                }).join('') : '';
                if (bars) body.push(`<path d="${bars}" stroke="${esc(c)}" stroke-width="1.5" fill="none"/>`);
                body.push(`<g fill="${esc(c)}">${(r.xs || []).map((x, k) => (ok(x, r.ys[k]) ? `<circle cx="${X(x).toFixed(1)}" cy="${Y(r.ys[k]).toFixed(1)}" r="${size}"/>` : '')).join('')}</g>`);
                break;
            }
            case 'heatmap': {
                const href = heatmapImage(r, layer.colormap);
                const [ix0, ix1, iy0, iy1] = r.extent || [xr[0], xr[1], yr[0], yr[1]];
                const px0 = X(ix0);
                const px1 = X(ix1);
                const py0 = Y(iy1);
                const py1 = Y(iy0);
                if (href) body.push(`<image href="${href}" x="${Math.min(px0, px1).toFixed(1)}" y="${Math.min(py0, py1).toFixed(1)}" width="${Math.abs(px1 - px0).toFixed(1)}" height="${Math.abs(py1 - py0).toFixed(1)}" preserveAspectRatio="none" opacity="${num(layer.opacity, 1)}"/>`);
                if (layer.colorbar !== 'no' && L.bar) {
                    const bx = L.left + L.w + L.fs * 0.9;
                    const bw = L.fs * 0.8;
                    // bands, not a gradient: a gradient is found by an id, and the same id twice on a
                    // page (a plot and its thumbnail) shows the first one's, hidden or not
                    const n = 48;
                    const bands = Array.from({ length: n }, (_, k) => `<rect x="${bx}" y="${(L.top + k * L.h / n).toFixed(2)}" width="${bw}" height="${(L.h / n + 0.5).toFixed(2)}" fill="rgb(${colormap(layer.colormap, 1 - (k + 0.5) / n).join(',')})"/>`).join('');
                    over.push(`<g>${bands}</g><rect x="${bx}" y="${L.top}" width="${bw}" height="${L.h}" fill="none" stroke="${esc(colour)}" stroke-opacity="0.4"/>`);
                    axisTicks(r.zr, 5, '').forEach(t => {
                        if (t.v < r.zr[0] || t.v > r.zr[1]) return;
                        const yy = L.top + (1 - (t.v - r.zr[0]) / (r.zr[1] - r.zr[0])) * L.h;
                        over.push(`<text x="${bx + bw + fs * 0.4}" y="${(yy + fs * 0.35).toFixed(1)}" font-size="${fs.toFixed(1)}" font-family="${font}" fill="${esc(colour)}">${t.text}</text>`);
                    });
                }
                break;
            }
            case 'contour': {
                // at:"0.5, 1, 2": those values; levels:N: N levels across the range
                const levels = layer.at !== undefined && layer.at !== '' ? String(layer.at).split(/[,;\s]+/).map(v => paramValue({ v, lang: layer.lang }, 'v', vars, NaN)).filter(Number.isFinite)
                    : (() => { const n = Math.max(1, Math.round(Number(layer.levels) || 10)); return Array.from({ length: n }, (_, k) => r.zr[0] + (r.zr[1] - r.zr[0]) * (k + 0.5) / n); })();
                contourSegments(r, r.extent ? [r.extent[0], r.extent[1]] : xr, r.extent ? [r.extent[2], r.extent[3]] : yr, levels).forEach(([level, segs]) => {
                    if (!segs.length) return;
                    const lc = layer.colormap ? `rgb(${colormap(layer.colormap, (level - r.zr[0]) / (r.zr[1] - r.zr[0])).join(',')})` : c;
                    const d = chainSegments(segs).map(line => line.map(([x, y], k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')).join('');
                    body.push(`<path d="${d}" ${stroke(layer, lc, 2)}/>`);
                });
                break;
            }
            case 'quiver': {
                const cell = Math.min(L.w / r.nx, L.h / r.ny);
                const px = (a) => [a[2] * L.w / (xr[1] - xr[0]), -a[3] * L.h / (yr[1] - yr[0])];
                let longest = 0;
                r.arrows.forEach(a => { const [u, v] = px(a); const m = Math.hypot(u, v); if (Number.isFinite(m) && m > longest) longest = m; });
                const k = isSet(layer.scale) ? Number(layer.scale) : (longest ? cell * 0.85 / longest : 0);
                const d = r.arrows.map(a => {
                    const [u, v] = px(a).map(q => q * k);
                    const m = Math.hypot(u, v);
                    if (!Number.isFinite(m) || m < 0.5) return '';
                    const x1 = X(a[0]) - u / 2;
                    const y1 = Y(a[1]) - v / 2;
                    const x2 = x1 + u;
                    const y2 = y1 + v;
                    const hl = Math.min(m * 0.35, cell * 0.3);
                    const ang = Math.atan2(v, u);
                    const h1 = [x2 - hl * Math.cos(ang - 0.45), y2 - hl * Math.sin(ang - 0.45)];
                    const h2 = [x2 - hl * Math.cos(ang + 0.45), y2 - hl * Math.sin(ang + 0.45)];
                    return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}M${h1[0].toFixed(1)} ${h1[1].toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${h2[0].toFixed(1)} ${h2[1].toFixed(1)}`;
                }).join('');
                body.push(`<path d="${d}" ${stroke(layer, c, 2)}/>`);
                break;
            }
            case 'vline':
                if (ok(r.x, yr[0]) && r.x >= xr[0] && r.x <= xr[1]) {
                    body.push(`<path d="M${X(r.x).toFixed(1)} ${L.top}V${L.top + L.h}" ${stroke({ dash: 'dashed', ...layer }, c, 2)}/>`);
                    if (layer.label) over.push(`<text x="${(X(r.x) + fs * 0.3).toFixed(1)}" y="${(L.top + fs * 1.1).toFixed(1)}" font-size="${fs.toFixed(1)}" font-family="${font}" fill="${esc(c)}">${esc(layer.label)}</text>`);
                }
                break;
            case 'hline':
                if (ok(xr[0], r.y) && r.y >= yr[0] && r.y <= yr[1]) {
                    body.push(`<path d="M${L.left} ${Y(r.y).toFixed(1)}H${L.left + L.w}" ${stroke({ dash: 'dashed', ...layer }, c, 2)}/>`);
                    if (layer.label) over.push(`<text x="${(L.left + L.w - fs * 0.3).toFixed(1)}" y="${(Y(r.y) - fs * 0.4).toFixed(1)}" text-anchor="end" font-size="${fs.toFixed(1)}" font-family="${font}" fill="${esc(c)}">${esc(layer.label)}</text>`);
                }
                break;
            case 'point':
                if (ok(r.x, r.y)) {
                    body.push(`<circle cx="${X(r.x).toFixed(1)}" cy="${Y(r.y).toFixed(1)}" r="${num(layer.size, 7)}" fill="${esc(c)}"/>`);
                    if (layer.label) over.push(`<text x="${(X(r.x) + fs * 0.6).toFixed(1)}" y="${(Y(r.y) - fs * 0.5).toFixed(1)}" font-size="${fs.toFixed(1)}" font-family="${font}" fill="${esc(c)}">${esc(layer.label)}</text>`);
                }
                break;
            case 'text':
                if (ok(r.x, r.y)) over.push(`<text x="${X(r.x).toFixed(1)}" y="${Y(r.y).toFixed(1)}" text-anchor="${{ left: 'start', center: 'middle', right: 'end' }[layer.align] || 'start'}" font-size="${(num(layer.size, fs)).toFixed(1)}" font-family="${font}" fill="${esc(layer.color || colour)}">${esc(layer.label || layer.code || '')}</text>`);
                break;
            default:
                errors.push(`unknown layer: .${layer.kind}`);
        }
    });
    // kept inside the rectangle by an <svg> of its own, not a clip-path: a clip-path is found
    // by an id, and a plot's thumbnail (or any copy) on the same page has the same ids; the
    // browser takes the first, which in a hidden copy clips nothing
    parts.push(`<svg class="gl-plot-area" x="${L.left}" y="${L.top}" width="${L.w}" height="${L.h}" viewBox="${L.left} ${L.top} ${L.w} ${L.h}" overflow="hidden">${body.join('')}</svg>`);
    // axes (zero lines when inside), ticks
    const labels = [];
    if (spec.axes === 'zero') {
        // through the origin (or the nearest edge), with arrows; numbers next to them
        const ax = categories || xlog ? yr[0] : Math.min(Math.max(0, yr[0]), yr[1]);
        const ay = xlog ? xr[0] : Math.min(Math.max(0, xr[0]), xr[1]);
        const Y0 = Y(ylog ? yr[0] : ax);
        const X0 = X(xlog ? xr[0] : ay);
        const a = L.fs * 0.35;
        parts.push(`<path d="M${L.left} ${Y0.toFixed(1)}H${L.left + L.w}M${(L.left + L.w - a).toFixed(1)} ${(Y0 - a / 2).toFixed(1)}L${L.left + L.w} ${Y0.toFixed(1)}L${(L.left + L.w - a).toFixed(1)} ${(Y0 + a / 2).toFixed(1)}M${X0.toFixed(1)} ${L.top + L.h}V${L.top}M${(X0 - a / 2).toFixed(1)} ${(L.top + a).toFixed(1)}L${X0.toFixed(1)} ${L.top}L${(X0 + a / 2).toFixed(1)} ${(L.top + a).toFixed(1)}" stroke="${esc(colour)}" stroke-opacity="0.8" stroke-width="1.5" fill="none"/>`);
        const tick = L.fs * 0.2;
        xt.forEach(t => {
            if (t.v <= xr[0] || t.v >= xr[1] || (!xlog && Math.abs(t.v - ay) < 1e-12)) return;
            labels.push(`<text x="${X(t.v).toFixed(1)}" y="${(Y0 + fs * 1.3).toFixed(1)}" text-anchor="middle">${esc(t.text)}</text>`);
            parts.push(`<path d="M${X(t.v).toFixed(1)} ${(Y0 - tick).toFixed(1)}V${(Y0 + tick).toFixed(1)}" stroke="${esc(colour)}" stroke-opacity="0.8"/>`);
        });
        yt.forEach(t => {
            if (t.v <= yr[0] || t.v >= yr[1] || (!ylog && Math.abs(t.v - ax) < 1e-12)) return;
            labels.push(`<text x="${(X0 - fs * 0.4).toFixed(1)}" y="${(Y(t.v) + fs * 0.35).toFixed(1)}" text-anchor="end">${esc(t.text)}</text>`);
            parts.push(`<path d="M${(X0 - tick).toFixed(1)} ${Y(t.v).toFixed(1)}H${(X0 + tick).toFixed(1)}" stroke="${esc(colour)}" stroke-opacity="0.8"/>`);
        });
    } else if (spec.axes !== 'none') {
        parts.push(`<path d="M${L.left} ${L.top}V${L.top + L.h}H${L.left + L.w}" stroke="${esc(colour)}" stroke-opacity="0.7" stroke-width="1.5" fill="none"/>`);
        if (!ylog && yr[0] < 0 && yr[1] > 0) parts.push(`<path d="M${L.left} ${Y(0).toFixed(1)}H${L.left + L.w}" stroke="${esc(colour)}" stroke-opacity="0.35" stroke-width="1" fill="none"/>`);
        if (!xlog && !categories && xr[0] < 0 && xr[1] > 0) parts.push(`<path d="M${X(0).toFixed(1)} ${L.top}V${L.top + L.h}" stroke="${esc(colour)}" stroke-opacity="0.35" stroke-width="1" fill="none"/>`);
        xt.forEach(t => { if (t.v >= xr[0] - 1e-9 && t.v <= xr[1] + 1e-9) labels.push(`<text x="${X(t.v).toFixed(1)}" y="${(L.top + L.h + fs * 1.4).toFixed(1)}" text-anchor="middle">${esc(t.text)}</text>`); });
        yt.forEach(t => labels.push(`<text x="${(L.left - fs * 0.5).toFixed(1)}" y="${(Y(t.v) + fs * 0.35).toFixed(1)}" text-anchor="end">${esc(t.text)}</text>`));
    }
    parts.push(`<g fill="${esc(colour)}" font-size="${fs.toFixed(1)}" font-family="${font}">${labels.join('')}</g>`);
    parts.push(over.join(''));
    if (spec.scriptError) errors.unshift(spec.scriptError);
    if (ev.notes && ev.notes.length) {
        parts.push(`<g class="gl-plot-notes" font-size="${(fs * 0.85).toFixed(1)}" font-family="${font}" fill="${esc(colour)}" fill-opacity="0.6">${ev.notes.map((n, k) => `<text x="${L.left + L.w - fs * 0.5}" y="${L.top + L.h - fs * (0.6 + k * 1.2)}" text-anchor="end">${esc(n)}</text>`).join('')}</g>`);
    }
    if (errors.length) {
        parts.push(`<g font-size="${fs.toFixed(1)}" font-family="${font}" fill="#dc2626">${errors.slice(0, 4).map((e, k) => `<text x="${L.left + fs}" y="${L.top + fs * (1.5 + k * 1.3)}">${esc(e)}</text>`).join('')}</g>`);
    }
    // the title it was drawn with: a script's title can follow the variables (liveTitle)
    const titled = spec.title !== undefined ? ` data-gltitle="${esc(String(spec.title))}"` : '';
    return `<svg class="gl-plot-svg"${titled} xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;overflow:visible">${parts.join('')}</svg>`;
}

/** How a layer shows in a legend: 'line', 'area' or 'dot'. */
export function legendStyle(kind) {
    if (LINE_KINDS.has(kind)) return 'line';
    if (kind === 'points' || kind === 'point') return 'dot';
    return 'area';
}

// ---------- live values in a page ----------

/** Objects whose settings are formulas (data-glbind, core/bindings.js): moved, sized, turned, shown for these values. */
// ---------- connectors in an exported page (core/connectors.js, kept in step) ----------

const SIDE_NORMALS = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0], center: [0, 0] };

function boxAnchor(box, side) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const local = { top: [0, -box.height / 2], right: [box.width / 2, 0], bottom: [0, box.height / 2], left: [-box.width / 2, 0], center: [0, 0] }[side] || [0, 0];
    const a = (box.rotate || 0) * Math.PI / 180;
    const turn = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const [dx, dy] = turn(local);
    return { point: [cx + dx, cy + dy], normal: turn(SIDE_NORMALS[side] || [0, 0]) };
}

function boxFacing(box, toward) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const a = -(box.rotate || 0) * Math.PI / 180;
    const vx = toward[0] - cx;
    const vy = toward[1] - cy;
    const lx = vx * Math.cos(a) - vy * Math.sin(a);
    const ly = vx * Math.sin(a) + vy * Math.cos(a);
    return Math.abs(lx) / (box.width || 1) >= Math.abs(ly) / (box.height || 1) ? (lx >= 0 ? 'right' : 'left') : (ly >= 0 ? 'bottom' : 'top');
}

function connectorRoute(a, na, b, nb, kind) {
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (kind === 'curved') {
        const k = Math.max(30, dist * 0.4);
        const dir = (n, from, to) => (n[0] || n[1] ? n : [(to[0] - from[0]) / dist, (to[1] - from[1]) / dist]);
        const da = dir(na, a, b);
        const db = dir(nb, b, a);
        return { points: [a, [a[0] + da[0] * k, a[1] + da[1] * k], [b[0] + db[0] * k, b[1] + db[1] * k], b], bezier: true };
    }
    if (kind === 'elbow') {
        const horizontal = (n) => Math.abs(n[0]) >= Math.abs(n[1]) && (n[0] || n[1]);
        const ha = na[0] || na[1] ? horizontal(na) : Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
        const hb = nb[0] || nb[1] ? horizontal(nb) : ha;
        let pts;
        if (ha && hb) { const mx = (a[0] + b[0]) / 2; pts = [a, [mx, a[1]], [mx, b[1]], b]; }
        else if (!ha && !hb) { const my = (a[1] + b[1]) / 2; pts = [a, [a[0], my], [b[0], my], b]; }
        else if (ha) pts = [a, [b[0], a[1]], b];
        else pts = [a, [a[0], b[1]], b];
        return { points: pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01), bezier: false };
    }
    return { points: [a, b], bezier: false };
}

/** Lines attached to shapes that moved (data-glconnect): redrawn from where the shapes are now. */
function liveConnectors(root) {
    within(root, '[data-glconnect]').forEach(node => {
        let spec;
        try { spec = JSON.parse(node.getAttribute('data-glconnect')); } catch (e) { return; }
        const scope = node.parentElement || root;
        const boxOf = (end) => {
            if (!end) return null;
            // a version not shown (export/versions.js): its copy skipped
            const t = scope.querySelector(`:scope > [data-glid="${end.id}"]:not([data-glv]:not(.gl-von))`);
            if (!t) return null;
            const px = (v) => parseFloat(v) || 0;
            const rot = /rotate\((-?[\d.]+)deg\)/.exec(t.style.transform || '');
            return { x: px(t.style.left), y: px(t.style.top), width: px(t.style.width), height: px(t.style.height), rotate: rot ? Number(rot[1]) : 0, off: t.classList.contains('gl-off') };
        };
        const A0 = boxOf(spec.from);
        const B0 = boxOf(spec.to);
        if (!A0 && !B0) return;
        // hidden by its own condition (liveBindings), or one of its ends hidden
        node.classList.toggle('gl-off', node.hasAttribute('data-gloffself') || Boolean((A0 && A0.off) || (B0 && B0.off)));
        const centre = (b) => [b.x + b.width / 2, b.y + b.height / 2];
        const freeA = (spec.free && spec.free[0]) || [0, 0];
        const freeB = (spec.free && spec.free[1]) || [0, 0];
        const end = (box, e, other, free) => (box ? boxAnchor(box, e.side === 'auto' ? boxFacing(box, other) : e.side) : { point: free, normal: [0, 0] });
        const A = end(A0, spec.from, B0 ? centre(B0) : freeB, freeA);
        const B = end(B0, spec.to, A0 ? centre(A0) : freeA, freeB);
        const { points, bezier } = connectorRoute(A.point, A.normal, B.point, B.normal, spec.route);
        let x = Math.min(...points.map(p => p[0]));
        let y = Math.min(...points.map(p => p[1]));
        let w = Math.max(...points.map(p => p[0])) - x;
        let h = Math.max(...points.map(p => p[1])) - y;
        if (w < 1) { x -= (1 - w) / 2; w = 1; }
        if (h < 1) { y -= (1 - h) / 2; h = 1; }
        Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        const svg = node.querySelector('svg');
        const path = svg && svg.querySelector(':scope > path'); // the line (an arrowhead's path is in <defs>)
        if (!path) return;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        const P = (p) => `${(p[0] - x).toFixed(2)},${(p[1] - y).toFixed(2)}`;
        let d = `M${P(points[0])}`;
        if (bezier) d += ` C${P(points[1])} ${P(points[2])} ${P(points[3])}`;
        else d += points.slice(1).map(p => ` L${P(p)}`).join('');
        path.setAttribute('d', d);
    });
}

function liveBindings(root, vars) {
    within(root, '[data-glbind]').forEach(node => {
        let formulas;
        try { formulas = JSON.parse(node.getAttribute('data-glbind')); } catch (e) { return; }
        const value = (code) => {
            const f = compileFormula(String(code), 'python');
            if (f.error || f.names.some(n => !(n in vars))) return NaN;
            try { const v = f.exec(Object.assign(Object.create(null), vars)); return typeof v === 'boolean' ? (v ? 1 : 0) : Number(v); } catch (e) { return NaN; }
        };
        // a circle: its box from the centre and radius (formulas or their values)
        if (formulas.__circle) {
            const base = formulas.__circle;
            const pick = (k) => (formulas[k] !== undefined ? value(formulas[k]) : Number(base[k]));
            const cx = pick('cx');
            const cy = pick('cy');
            const r = Math.max(0, pick('r'));
            if ([cx, cy, r].every(Number.isFinite)) {
                node.style.left = `${cx - r}px`;
                node.style.top = `${cy - r}px`;
                node.style.width = `${2 * r}px`;
                node.style.height = `${2 * r}px`;
            }
        }
        Object.entries(formulas).forEach(([key, code]) => {
            if (key.startsWith('__')) return;
            const f = compileFormula(String(code), 'python');
            if (f.error || f.names.some(n => !(n in vars))) return;
            let v;
            try { v = f.exec(Object.assign(Object.create(null), vars)); } catch (e) { return; }
            if (COLOR_KEYS.includes(key)) { if (typeof v === 'string') applyColor(node, key, v); return; }
            v = typeof v === 'boolean' ? (v ? 1 : 0) : Number(v);
            if (!Number.isFinite(v)) return;
            const px = `${Math.round(v * 1000) / 1000}px`;
            switch (key) {
                case 'x': node.style.left = px; break;
                case 'y': node.style.top = px; break;
                case 'width': node.style.width = px; break;
                case 'height': node.style.height = px; break;
                case 'rotate': node.style.transform = v ? `rotate(${v}deg)` : ''; break;
                case 'opacity': node.style.opacity = String(Math.max(0, Math.min(1, v))); break;
                case 'visible': node.classList.toggle('gl-off', !v); node.toggleAttribute('data-gloffself', !v); break;
                case 'fontSize': node.style.fontSize = px; break;
                case 'borderWidth': node.style.borderWidth = px; break;
                default: break; // other settings: their starting value (they need the whole object redrawn)
            }
        });
    });
    liveConnectors(root);
}

/** Nodes of `root` matching `selector`, but not inside the print pages (unless `root` is one). */
function within(root, selector) {
    const inPrint = root.classList && root.classList.contains('print-page');
    return [...root.querySelectorAll(selector)].filter(n => inPrint || !n.closest('.print-pages'));
}

/** The value \\var{name} shows: a variable, or a path picked by others (results[opt].acc); undefined if none. */
export function variableValue(name, vars) {
    if (name in vars) return vars[name];
    if (!name.includes('[')) return undefined;
    const f = compileFormula(name, 'python');
    if (f.error || f.names.some(n => !(n in vars))) return undefined;
    try { return f.exec(Object.assign(Object.create(null), vars)); } catch (e) { return undefined; }
}

/** Shows the variables' current values in `root` and redraws its plots. */
export function liveUpdate(root, vars) {
    if (!root) return;
    liveBindings(root, vars);
    liveInputs(root, vars);
    within(root, '[data-glvar]').forEach(node => {
        if (node.tagName === 'INPUT') return;
        const name = node.getAttribute('data-glvar');
        const value = variableValue(name, vars);
        if (value === undefined) return;
        const text = formatValue(value, node.getAttribute('data-glfmt') || '');
        if (node.classList.contains('gl-var')) node.textContent = text;
        else node.innerHTML = `<span class="mord">${esc(text)}</span>`; // inside KaTeX math
    });
    within(root, 'input[data-glslider]').forEach(input => {
        const name = input.getAttribute('data-glslider');
        if (name in vars && input !== document.activeElement && Number(input.value) !== Number(vars[name])) input.value = vars[name];
    });
    within(root, '[data-gl-plot]').forEach(box => livePlot(box, vars));
}

// ---------- plots following the variables ----------

/** The variables a plot's settings may read: those whose name (its first part, for
 * `res.adam`) is written somewhere in them. More than it reads, never fewer. */
function plotInputs(text, vars) {
    const words = new Set(text.match(/[A-Za-z_]\w*/g) || []);
    return Object.keys(vars).filter(n => words.has(n.split('.')[0])).sort();
}

/** What a plot's drawing depends on: its settings and the values of the variables in them. */
function plotKey(text, vars) {
    const value = (v) => (v && typeof v === 'object' ? JSON.stringify(v) : String(v));
    return text + '\u0000' + plotInputs(text, vars).map(n => `${n}=${value(vars[n])}`).join('\u0000');
}

/** One plot (a [data-gl-plot] box) drawn again for `vars`, unless what it shows is unchanged. */
function livePlot(box, vars) {
    const text = box.getAttribute('data-gl-plot');
    const key = plotKey(text, vars);
    if (box._glPlotKey === key) return; // a slider the plot doesn't use
    box._glPlotKey = key;
    let spec;
    try {
        spec = JSON.parse(text);
    } catch (e) {
        return;
    }
    if (box._glPlotLoading) { box._glPlotNext = { ...vars }; return; } // drawn when the one loading is shown
    drawPlot(box, spec, vars);
    // the legend's rows: only the layers shown (a "visible when" condition)
    const rows = box.querySelectorAll('[data-gl-legend-layer]');
    if (rows.length) {
        const shown = shownLayers(spec, vars);
        rows.forEach(row => { row.style.display = shown[Number(row.getAttribute('data-gl-legend-layer'))] === false ? 'none' : 'flex'; });
        const legend = box.querySelector('.gl-plot-legend');
        if (legend) legend.style.display = [...rows].some(r => r.style.display !== 'none') ? '' : 'none';
    }
}

/** A script plot's title written with the values (plt.title(f'n = {n}')): the title above
 * the drawing (HTML, drawn once with the starting values) follows. Plain text only: a title
 * with math or Markdown keeps its first rendering (no KaTeX in an exported page). */
function liveTitle(box, fresh) {
    const node = box.querySelector('.gl-plot-title');
    const title = fresh && fresh.getAttribute && fresh.getAttribute('data-gltitle');
    if (!node || title === null || node.textContent.trim() === title || /[$\\*_`]/.test(title)) return;
    const p = node.firstElementChild && node.firstElementChild.tagName === 'P' ? node.firstElementChild : node; // the Markdown paragraph
    p.textContent = title;
}

/** Puts the plot's new drawing in place of the old one. A heatmap is a picture, shown
 * only once the browser has loaded it: the old drawing stays until then (else a frame
 * shows the plot without it, a blink), and while it loads, newer values wait, the
 * last ones drawn next. */
function drawPlot(box, spec, vars) {
    const holder = document.createElement('div');
    holder.innerHTML = plotSvg(spec, vars);
    const fresh = holder.firstChild;
    liveTitle(box, fresh);
    const old = box.querySelector('svg.gl-plot-svg');
    const pictures = [...fresh.querySelectorAll('image')];
    if (!old) { box.prepend(fresh); return; }
    if (!pictures.length) { old.replaceWith(fresh); return; }
    box._glPlotLoading = true;
    fresh.style.opacity = '0';
    old.after(fresh);
    let waiting = pictures.length;
    const loaded = () => {
        if (--waiting) return;
        fresh.style.opacity = '';
        old.remove();
        box._glPlotLoading = false;
        const next = box._glPlotNext;
        box._glPlotNext = null;
        if (next) { box._glPlotKey = null; livePlot(box, next); }
    };
    pictures.forEach(p => {
        p.addEventListener('load', loaded, { once: true });
        p.addEventListener('error', loaded, { once: true });
    });
}

/**
 * Sliders in `root` (input[data-glslider]) set their variable; `onChange(name,
 * value)` after each move. One set of listeners on `root`, so sliders added
 * later (the presenter view's copies of a slide) work too. Clicks and keys
 * on a slider stay there (they don't change slide or start a drag).
 */
export function bindSliders(root, vars, onChange) {
    if (!root || root._glSliders) return;
    root._glSliders = true;
    // sliders, and the other inputs (checkbox, number box, text box, choice)
    const control = (e) => (e.target && e.target.closest ? e.target.closest('input[data-glslider], [data-glinput]') : null);
    ['pointerdown', 'mousedown', 'click', 'dblclick', 'keydown', 'wheel', 'touchstart'].forEach(t => root.addEventListener(t, (e) => {
        if (control(e)) e.stopPropagation();
    }));
    root.addEventListener('input', (e) => {
        const node = control(e);
        if (!node) return;
        let name;
        let value;
        if (node.hasAttribute('data-glslider')) { name = node.getAttribute('data-glslider'); value = Number(node.value); }
        else { name = node.getAttribute('data-glinput'); value = readControl(node); }
        if (value === undefined) return;
        vars[name] = value;
        onChange(name, value);
    });
    // a colour key's legend (elements/colorkey, data-gltype="keys"): a click on a key turns it off or on;
    // its variable is the list of keys on
    root.addEventListener('click', (e) => {
        const key = e.target && e.target.closest ? e.target.closest('[data-glkey]') : null;
        const box = key && key.closest('[data-glinput][data-gltype="keys"]');
        if (!box || box.getAttribute('data-glclickable') === 'no') return;
        key.classList.toggle('off');
        const name = box.getAttribute('data-glinput');
        const value = [...box.querySelectorAll('[data-glkey]')].filter(k => !k.classList.contains('off')).map(k => k.getAttribute('data-glkey'));
        vars[name] = value;
        onChange(name, value);
    });
    // A clicked input keeps the keys until Esc or Enter (or a click
    // elsewhere): they let go of it, without ending the slide show. (In
    // full screen the browser keeps Esc for leaving full screen: Enter then.)
    root.addEventListener('keydown', (e) => {
        const node = control(e);
        if (node && (e.key === 'Escape' || e.key === 'Enter')) {
            e.preventDefault();
            node.blur();
        }
    });
}

// ---------- inputs: checkbox, number box, text box, choice ----------
// <input / select data-glinput="name" data-gltype="bool | number | text | choice | choices">

/** The value a control holds (undefined when it isn't one yet: a number box half typed). */
function readControl(node) {
    const type = node.getAttribute('data-gltype');
    if (type === 'bool') return node.checked;
    if (type === 'number') {
        const v = Number(node.value);
        if (node.value === '' || !Number.isFinite(v)) return undefined;
        const lo = node.min !== '' ? Number(node.min) : -Infinity;
        const hi = node.max !== '' ? Number(node.max) : Infinity;
        return Math.min(Math.max(v, lo), hi);
    }
    if (type === 'choices') return [...node.selectedOptions].map(o => o.value);
    return node.value;
}

/** Where the controls in `root` start, as the page writes them (not where they were moved): { name: value }. */
export function controlStarts(root) {
    const out = {};
    within(root, 'input[data-glslider]').forEach(node => { out[node.getAttribute('data-glslider')] = Number(node.defaultValue); });
    within(root, '[data-glinput]').forEach(node => {
        const type = node.getAttribute('data-gltype');
        let value;
        if (type === 'bool') value = node.defaultChecked;
        else if (node.tagName === 'SELECT') {
            const picked = [...node.options].filter(o => o.defaultSelected).map(o => o.value);
            value = type === 'choices' ? picked : (picked[0] ?? (node.options[0] ? node.options[0].value : ''));
        } else if (type === 'number') {
            value = Number(node.defaultValue);
            if (node.defaultValue === '' || !Number.isFinite(value)) return;
        } else if (node.tagName === 'INPUT') value = node.defaultValue;
        else return; // a colour key's legend: its keys, not a start
        out[node.getAttribute('data-glinput')] = value;
    });
    return out;
}

/** A colour key's legend with only:"=pick": the keys not listed now hidden. */
function liveOnly(root, vars) {
    within(root, '[data-glonly]').forEach(node => {
        const code = node.getAttribute('data-glonly');
        let v = variableValue(code, vars);
        if (v === undefined) {
            const f = compileFormula(code, 'python');
            if (f.error || f.names.some(n => !(n in vars))) return;
            try { v = f.exec(Object.assign(Object.create(null), vars)); } catch (e) { return; }
        }
        const list = (Array.isArray(v) ? v : [v]).map(String);
        node.querySelectorAll('[data-glkey]').forEach(k => { const out = !list.includes(k.getAttribute('data-glkey')); k.classList.toggle('unlisted', out); k.style.display = out ? 'none' : 'flex'; });
    });
}

/** Shows the variables' values in the controls of `root` (not the one being typed in). */
function liveInputs(root, vars) {
    liveOnly(root, vars);
    within(root, '[data-glinput]').forEach(node => {
        const name = node.getAttribute('data-glinput');
        if (!(name in vars) || node === document.activeElement) return;
        const v = vars[name];
        const type = node.getAttribute('data-gltype');
        if (type === 'bool') node.checked = Boolean(v);
        else if (type === 'keys') node.querySelectorAll('[data-glkey]').forEach(k => k.classList.toggle('off', !(Array.isArray(v) && v.includes(k.getAttribute('data-glkey')))));
        else if (type === 'choices') [...node.options].forEach(o => { o.selected = Array.isArray(v) && v.includes(o.value); });
        else if (String(node.value) !== String(v)) node.value = v;
    });
}

// ---------- animations (elements/animation) ----------
//   mu: -2 -> 2          from one value to another (numbers or formulas)
//   phase = 2*pi*t/4     a formula of t (seconds) and p (the eased progress, 0 to 1)

/** An animation's lines: [{ name, from, to } | { name, formula } | { error }]. */
export function parseTracks(text) {
    const out = [];
    String(text || '').split('\n').forEach(raw => {
        const line = withoutComment(raw).trim();
        if (!line) return;
        let m = line.match(/^([A-Za-z_]\w*)\s*:\s*(.+?)\s*(?:->|→)\s*(.+)$/);
        if (m) { out.push({ name: m[1], from: m[2], to: m[3] }); return; }
        m = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
        if (m) out.push({ name: m[1], formula: m[2] });
        else out.push({ error: `can't read “${line}” (name: from -> to, or name = formula of t)` });
    });
    return out;
}

const EASE = { linear: (p) => p, in: (p) => p * p, out: (p) => 1 - (1 - p) ** 2, inout: (p) => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2) };
export const EASINGS = Object.keys(EASE);

/** Where an animation is at t seconds: { p (0 to 1), done }. */
export function animationProgress(spec, t) {
    const d = Number(spec.duration);
    if (!(d > 0)) return { p: 0, done: false };
    const x = Math.max(0, t) / d;
    if (spec.repeat === 'loop') return { p: x % 1, done: false };
    if (spec.repeat === 'bounce') { const q = x % 2; return { p: q <= 1 ? q : 2 - q, done: false }; }
    return { p: Math.min(1, x), done: x >= 1 };
}

function trackValue(code, env) {
    if (isSet(code)) return Number(code);
    const f = compileFormula(String(code), 'python');
    if (f.error) throw new FormulaError(f.error);
    return Number(f.exec(Object.assign(Object.create(null), env)));
}

/** The values an animation gives at t seconds: { values: { name: value }, done }. */
export function animationAt(spec, t, vars) {
    const { p, done } = animationProgress(spec, t);
    const e = (EASE[spec.easing] || EASE.linear)(p);
    const env = { ...(vars || {}), t: Math.max(0, t), p: e };
    const values = {};
    parseTracks(spec.tracks).forEach(tr => {
        if (tr.error) return;
        try {
            if (tr.formula !== undefined) values[tr.name] = trackValue(tr.formula, { ...env, ...values });
            else {
                const a = trackValue(tr.from, env);
                const b = trackValue(tr.to, env);
                values[tr.name] = a + (b - a) * e;
            }
        } catch (err) { /* a track that can't be computed is left alone */ }
    });
    return { values, done };
}

/** Where an animation ends (once: at its end; a loop, a bounce or no duration: its start). */
export function animationEnd(spec, vars) {
    const d = Number(spec.duration);
    const once = !spec.repeat || spec.repeat === 'once';
    return animationAt(spec, d > 0 && once ? d : 0, vars).values;
}

/**
 * Plays animations: start(key, spec) / stop(key); each frame (about 30 a
 * second) their values go into `vars` and `redraw()` runs. touch(name):
 * someone moved that variable by hand, the animations driving it stop.
 */
export function animationPlayer(vars, redraw, fps = 30) {
    const running = new Map();
    let frame = null;
    let last = 0;
    const tick = (now) => {
        frame = null;
        if (now - last >= 1000 / fps) {
            last = now;
            for (const [key, a] of running) {
                const { values, done } = animationAt(a.spec, (now - a.t0) / 1000, vars);
                Object.assign(vars, values);
                if (done) running.delete(key);
            }
            redraw();
        }
        if (running.size) frame = requestAnimationFrame(tick);
    };
    return {
        start(key, spec) {
            if (running.has(key)) return;
            running.set(key, { spec, t0: performance.now() });
            if (!frame) frame = requestAnimationFrame(tick);
        },
        stop(key) { running.delete(key); },
        stopAll() { running.clear(); },
        keys: () => [...running.keys()],
        touch(name) {
            for (const [key, a] of running) if (parseTracks(a.spec.tracks).some(tr => tr.name === name)) running.delete(key);
        },
        isRunning: () => running.size > 0,
    };
}
