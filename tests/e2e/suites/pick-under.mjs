// Reaching an object under others (editor/pickUnder.js): right-click →
// Select (at the end of the menu) lists what is under the pointer, top first; Tab / Shift+Tab go
// through the objects in drawing order; the page tutorial's three stacked
// cards each reachable.
import { launchBrowser, BASE_URL } from '../helpers.mjs';

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('dialog', d => { errors.push('dialog: ' + d.message()); d.dismiss(); });
const out = [];
const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' ? ' — ' + x : ''}`);
const app = (fn, arg) => page.evaluate(fn, arg);
await page.addInitScript(() => {
    const files = {};
    const ok = (o = {}) => Promise.resolve({ success: true, ...o });
    window.pywebview = { api: {
        get_recent_projects: () => ok({ projects: [] }), add_recent_project: () => ok(),
        get_inspector_settings: () => ok({ settings: null }), save_inspector_settings: () => ok(),
        scratch_folder: () => ok({ folder: '/tmp/gluon-tutorial-p' }),
        save_project_data: (p, c) => { files[p] = c; return ok(); },
        save_text_file: () => ok(), load_text_file: () => Promise.resolve({ success: false, error: 'File not found' }),
        list_project_fonts: () => ok({ fonts: [] }), list_system_fonts: () => ok({ families: [] }),
    } };
});
await page.goto(`${BASE_URL}/index.html`);
await page.waitForTimeout(400);

const selectedIds = () => app(async () => {
    const m = await import('/tests/e2e/page-api.js');
    const { activeElements, getSelectedElementIndices } = await import('/editor-core/session.js');
    return getSelectedElementIndices().map(i => activeElements()[i].id);
});
const menu = () => app(() => [...document.querySelectorAll('#gl-context-menu.open > *')].map(n => n.className === 'gl-menu-heading' ? `#${n.textContent}` : n.className === 'gl-menu-sep' ? '-' : n.textContent.trim()));
/** The screen point of slide point (x, y). */
const at = (x, y) => app(([x, y]) => {
    const c = document.getElementById('slide-canvas');
    const r = c.getBoundingClientRect();
    const s = r.width / c.offsetWidth;
    return [r.left + x * s, r.top + y * s];
}, [x, y]);

// ---------- three stacked boxes on a slide ----------
await app(async () => {
    await (await import('/ui/project.js')).openSampleProject();
    const { state } = await import('/tests/e2e/page-api.js');
    state.slides[0].elements = [
        { id: 11, type: 'shape', name: 'Back card', x: 300, y: 200, width: 600, height: 400, bg: '#dbeafe' },
        { id: 12, type: 'text', x: 320, y: 220, width: 560, height: 360, bg: '#fef3c7', content: 'The **middle** card, with $x^2$ in it and a long line' },
        { id: 13, type: 'text', name: 'Front card', x: 340, y: 240, width: 520, height: 320, bg: '#dcfce7', content: 'Front' },
        { id: 14, type: 'shape', name: 'Elsewhere', x: 1300, y: 700, width: 200, height: 200 },
    ];
    (await import('/tests/e2e/editor-api.js')).renderEditor();
});
await page.waitForTimeout(200);
let [x, y] = await at(600, 400);
await page.mouse.click(x, y, { button: 'right' });
await page.waitForTimeout(150);
let items = await menu();
const fromSelect = (list) => list.slice(list.indexOf('#Select'));
check('right-click on stacked objects: Select at the end, the top one first', JSON.stringify(fromSelect(items)) === JSON.stringify(['#Select', '▣Front card', '▢Text Box: The middle card, with … in it and…', '▢Back card']) && items[0] === '📄Go to Gluon file', JSON.stringify(items));
await page.click('#gl-context-menu.open button:has-text("Back card")');
await page.waitForTimeout(150);
check('choosing one selects it (the one at the back)', JSON.stringify(await selectedIds()) === '[11]', JSON.stringify(await selectedIds()));
check('…its properties shown', await app(() => document.querySelector('[data-prop="x"]').value === '300'));
await page.mouse.click(x, y, { button: 'right' });
await page.waitForTimeout(150);
items = await menu();
check('…marked in the list next time', fromSelect(items)[3] === '✓Back card', JSON.stringify(fromSelect(items)));
await page.keyboard.press('Escape');

[x, y] = await at(1400, 800);
await page.mouse.click(x, y, { button: 'right' });
await page.waitForTimeout(150);
items = await menu();
check('one object under the pointer: no Select list', !items.includes('#Select') && items[0] === '📄Go to Gluon file', JSON.stringify(items));
await page.keyboard.press('Escape');

// ---------- Tab / Shift+Tab ----------
await app(async () => {
    const { setSelectedElementIndices } = await import('/editor-core/session.js');
    setSelectedElementIndices([1], 1);
    (await import('/tests/e2e/editor-api.js')).renderEditor();
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
});
await page.keyboard.press('Tab');
check('Tab: the next object (drawn over it)', JSON.stringify(await selectedIds()) === '[13]', JSON.stringify(await selectedIds()));
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
check('…past the last, the first', JSON.stringify(await selectedIds()) === '[11]', JSON.stringify(await selectedIds()));
await page.keyboard.press('Shift+Tab');
check('Shift+Tab: the previous (around the start to the last)', JSON.stringify(await selectedIds()) === '[14]', JSON.stringify(await selectedIds()));

// a dialog open: Tab is the dialog's, the selection behind it kept
await app(async () => (await import('/ui/projectSettings.js')).openProjectSettings('presentation'));
await page.waitForTimeout(200);
await app(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
await page.keyboard.press('Tab');
check('a dialog open: Tab leaves the selection alone', JSON.stringify(await selectedIds()) === '[14]', JSON.stringify(await selectedIds()));
await page.keyboard.press('Escape');
await page.waitForTimeout(150);

// typing in the properties panel: Tab moves between its fields
await app(async () => { const { setSelectedElementIndices } = await import('/editor-core/session.js'); setSelectedElementIndices([0], 0); (await import('/tests/e2e/editor-api.js')).renderEditor(); });
await page.focus('#prop-x');
await page.keyboard.press('Tab');
check('Tab in a field of the panel: the next field, the selection kept', JSON.stringify(await selectedIds()) === '[11]' && await app(() => document.activeElement.id !== 'prop-x'));

// editing a text: Tab is the text's
await app(() => document.activeElement.blur());
[x, y] = await at(600, 400);
await page.mouse.dblclick(x, y);
await page.waitForTimeout(200);
const editing = await app(() => !!document.querySelector('#slide-canvas [contenteditable="true"]'));
await page.keyboard.press('Tab');
check('editing a text: Tab does not change the selection', editing && JSON.stringify(await selectedIds()) === '[13]', JSON.stringify([editing, await selectedIds()]));
await page.keyboard.press('Escape');
await page.waitForTimeout(150);

// ---------- the page tutorial's cards, stacked on its scroll stepper ----------
await app(async () => (await import('/ui/project.js')).openTutorial('page'));
await page.waitForTimeout(700);
const card = await app(async () => {
    const { state } = await import('/tests/e2e/page-api.js');
    const e = state.slides[0].elements.find(x => x.id === 38);
    const node = document.querySelector('#slide-canvas > [data-element-id="38"]');
    node.scrollIntoView({ block: 'center' });
    return { x: e.x + e.width / 2, y: e.y + e.height / 2 };
});
await page.waitForTimeout(200);
[x, y] = await at(card.x, card.y);
await page.mouse.click(x, y, { button: 'right' });
await page.waitForTimeout(150);
items = await menu();
const listed = items.slice(items.indexOf('#Select') + 1);
check('page tutorial: the three stacked cards listed, the top one first', listed.length === 3 && /Step 3/.test(listed[0]) && /Step 2/.test(listed[1]) && /Step 1/.test(listed[2]), JSON.stringify(listed));
await page.click(`#gl-context-menu.open button:has-text("${listed[2].replace(/^▢/, '').slice(0, 20)}")`);
await page.waitForTimeout(150);
check('…the one at the bottom (step 1) selected', JSON.stringify(await selectedIds()) === '[36]', JSON.stringify(await selectedIds()));
await app(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
await page.keyboard.press('Tab');
check('…Tab: the next card', JSON.stringify(await selectedIds()) === '[37]', JSON.stringify(await selectedIds()));

check('no errors', errors.length === 0, errors.join(' | '));
console.log(out.join('\n'));
await browser.close();
