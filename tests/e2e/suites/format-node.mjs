// The .gl format in Node, with no browser: core/gl/ and the element
// languages (elements/lang.js) read and write every test file, and what
// they give is what the app gives. This is what a compiler outside the app
// (and a second app on the same format) will stand on.
//
// For element types that have a language (elements/<type>/<type>.lang.js),
// their elements must come out the same in Node and in the app; a file
// whose every element type has one must be written identically. Element
// types still without a language are listed ("not yet in Node").
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, BASE_URL, FIXTURES_DIR, REPO_DIR } from '../helpers.mjs';

const out = [];
const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' ? ' — ' + JSON.stringify(x) : ''}`);
const imp = (p) => import(pathToFileURL(join(REPO_DIR, p)).href);

// ---------- the format in Node ----------
const gl = await imp('core/gl/glformat.js');
await imp('types/index.js');
await imp('elements/lang.js');
const { elementLangs, glSpecOf } = await imp('core/gl/elements.js');
const langTypes = new Set(elementLangs().map(l => l.type));
check('Node reads the format and the element languages', typeof gl.parseGl === 'function' && langTypes.size > 0, [...langTypes]);

// ---------- the files ----------
function glFiles(dir) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
        const p = join(dir, e.name);
        if (e.isDirectory()) return glFiles(p);
        return e.name.endsWith('.gl') && e.name !== 'macros.gl' ? [p] : [];
    });
}
const files = {};
for (const p of [...glFiles(FIXTURES_DIR), ...glFiles(join(REPO_DIR, 'tests', 'golden', 'decks'))]) files[relative(REPO_DIR, p)] = readFileSync(p, 'utf-8');
files['types/slides/tutorial.js'] = (await imp('types/slides/tutorial.js')).TUTORIAL_GL;
files['ui/example.js'] = (await imp('ui/example.js')).EXAMPLE_GL;

function roundTrip(m, text) {
    try {
        const p = m.parseGl(text);
        const s1 = m.serializeGl({ ...p, projectName: p.name });
        const s2 = m.serializeGl({ ...m.parseGl(s1), projectName: p.name });
        return { project: JSON.parse(JSON.stringify(p)), stable: s1 === s2, saved: s1 };
    } catch (e) {
        return { error: e.message };
    }
}

// ---------- the same in the app ----------
const browser = await launchBrowser();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`${BASE_URL}/index.html`);
await page.waitForTimeout(400);
const inApp = (text) => page.evaluate(async (text) => {
    const m = await import('/core/gl/glformat.js');
    try {
        const p = m.parseGl(text);
        const s1 = m.serializeGl({ ...p, projectName: p.name });
        return { project: JSON.parse(JSON.stringify(p)), saved: s1 };
    } catch (e) {
        return { error: e.message };
    }
}, text);

// The app's registry sees each language as the format does.
const appSpecs = await page.evaluate(async (types) => {
    const { ElementRegistry } = await import('/core/registry.js');
    return Object.fromEntries(types.map(t => [t, { props: ElementRegistry.get(t)?.gl?.props, numericProps: ElementRegistry.get(t)?.gl?.numericProps }]));
}, [...langTypes]);
for (const lang of elementLangs()) {
    const s = glSpecOf(lang);
    check(`the app registers '${lang.type}' with its language's parameters`, JSON.stringify(appSpecs[lang.type]) === JSON.stringify({ props: s.props, numericProps: s.numericProps }), appSpecs[lang.type]);
}

const isElement = (node) => typeof node.type === 'string' && 'x' in node && 'y' in node;
/**
 * The elements of a parsed project, at any depth, except inside an element
 * of a type without a language (Node doesn't read a group's children yet).
 */
function elementsOf(node, acc = [], all = false) {
    if (Array.isArray(node)) node.forEach(n => elementsOf(n, acc, all));
    else if (node && typeof node === 'object') {
        if (isElement(node)) {
            acc.push(node);
            if (!all && !langTypes.has(node.type)) return acc;
        }
        Object.values(node).forEach(v => elementsOf(v, acc, all));
    }
    return acc;
}

const missing = new Set();
let compared = 0;
let whole = 0;
for (const [name, text] of Object.entries(files)) {
    const node = roundTrip(gl, text);
    const app = await inApp(text);
    if (app.error) {
        check(`${name}: Node refuses it as the app does`, node.error === app.error, { node: node.error, app: app.error });
        continue;
    }
    check(`${name}: Node reads it and writes it back stably`, !node.error && node.stable, node.error || (node.stable ? '' : 'unstable'));
    if (node.error) continue;
    // macro definitions' children are a group's body: compared once group has a language
    const comparable = (p) => (langTypes.has('group') ? p : { ...p, macros: [] });
    // inside them, an element of a type without a language counts by its type only
    const typeOnly = (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && isElement(v) && !langTypes.has(v.type) ? { type: v.type } : v);
    const els = (p) => elementsOf(comparable(p)).filter(e => langTypes.has(e.type)).map(e => JSON.stringify(e, typeOnly));
    const a = els(app.project);
    const n = els(node.project);
    const same = a.length === n.length && a.every((e, i) => e === n[i]);
    compared += a.length;
    check(`${name}: its ${a.length} elements with a language are read as the app reads them`, same, same ? '' : { app: a.find((e, i) => e !== n[i]), node: n.find((e, i) => e !== a[i]) });
    const types = new Set(elementsOf(app.project, [], true).map(e => e.type));
    const without = [...types].filter(t => !langTypes.has(t));
    without.forEach(t => missing.add(t));
    if (!without.length) {
        whole++;
        check(`${name}: written as the app writes it`, node.saved === app.saved);
    }
}
check('some elements were compared', compared > 0, { elements: compared, wholeFiles: whole });
out.push(`INFO element types not yet in Node: ${[...missing].sort().join(', ') || '(none)'}`);

await browser.close();
console.log(out.join('\n'));
console.log('--- errors ---');
console.log(errors.length ? errors.join('\n') : '(none)');
