// Slide layouts (core/layouts.js, editor/layoutEditing.js, docs/layouts.md):
// the format (layout:, split:40, slot:, layouts.gl, a master's layouts:),
// placing by order, the panels (layout, its parameters, an element's slot,
// Free it / Back to the layout), empty slots with ＋ buttons, dragging
// (onto a slot: moves there; outside: freed with a note; Alt: never freed),
// typed positions free, new slides keep the layout, the export.
import { launchBrowser, BASE_URL } from '../helpers.mjs';

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const out = [];
const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' ? ' — ' + JSON.stringify(x) : ''}`);
const app = (fn, arg) => page.evaluate(fn, arg);

await page.goto(`${BASE_URL}/index.html`);
await page.waitForTimeout(300);
const GL = `.project {L} version:2 width:1920 height:1080

.slide {Results} id:1 layout:text-figure split:40
.element.text id:2 content:"Results"
.element.text id:3 content:"Adam converges faster than SGD on every run."
.element.shape id:4 width:400 height:300 bg:#93c5fd
.element.text id:5 x:1500 y:1000 width:300 height:50 content:"credit"

.slide {Plain} id:6
.element.shape id:7 x:100 y:100 width:200 height:150
`;
await app(async (gl) => {
    await (await import('/ui/project.js')).openSampleProject();
    const { applyProjectData, parseProjectContent, state } = await import('/core/state.js');
    applyProjectData(parseProjectContent(gl));
    state.gridSize = 0;
    (await import('/editor/editor.js')).selectSlide(0);
}, GL);
await page.waitForTimeout(300);

const els = () => app(async () => Object.fromEntries((await import('/core/state.js')).state.slides[0].elements.map(e => [e.id, { x: e.x, y: e.y, w: e.width, h: e.height, inLayout: Boolean(e.inLayout), slot: e.slot || null }])));
const text = () => app(async () => (await import('/core/state.js')).serializeProject());

// ---------- reading, placing, writing ----------
let e = await els();
check('read: no x / y → in the layout; x / y written → free', e[2].inLayout && e[3].inLayout && e[4].inLayout && !e[5].inLayout, e);
check('title slot: the first text, at the top (5% / 5%)', e[2].x === 96 && e[2].y === 54 && e[2].w === 1728, e[2]);
check('text slot: the second text, 40% wide (split:40 of this slide)', e[3].x === 96 && e[3].y === 227 && e[3].w === 768, e[3]);
check('figure slot: the shape on the right, its proportions kept (4:3)', e[4].x > 900 && Math.abs(e[4].w / e[4].h - 4 / 3) < 0.02, e[4]);
check('the free one stays where it was written', e[5].x === 1500 && e[5].y === 1000, e[5]);
let gl = await text();
check('written back: layout:text-figure split:40', /\.slide \{Results\} id:1 layout:text-figure split:40/.test(gl), gl.split('\n').find(l => l.startsWith('.slide {Results')));
check('…laid-out elements without x / y, the free one with them', /\.element\.text id:3\n/.test(gl) && !/id:3[^\n]*\bx:/.test(gl) && /id:5[^\n]*x:1500/.test(gl), gl.split('\n').filter(l => /id:[35]\b/.test(l)));

// ---------- the slide's panel ----------
await app(async () => { const { setSelectedElementIndices } = await import('/core/state.js'); setSelectedElementIndices([], null); (await import('/editor/editor.js')).renderEditor(); });
await page.waitForTimeout(150);
const panel = await app(() => ({
    value: document.querySelector('#slide-layout')?.value,
    options: [...document.querySelectorAll('#slide-layout option')].map(o => o.value),
    split: document.querySelector('[data-layout-param="split"]')?.value,
    gap: document.querySelector('[data-layout-param="gap"]')?.placeholder,
}));
check('slide panel: Layout = text-figure, all built-in layouts listed', panel.value === 'text-figure' && ['', 'title', 'section', 'title-content', 'two-columns', 'figure', 'two-figures', 'grid', 'comparison'].every(n => panel.options.includes(n)), panel);
check('…its parameters: split 40 (this slide), gap empty (the layout\'s 3)', panel.split === '40' && panel.gap === '3', panel);
await page.fill('[data-layout-param="split"]', '60');
await page.press('[data-layout-param="split"]', 'Tab');
await page.waitForTimeout(150);
e = await els();
check('split 60: the text column 60% wide', e[3].w === 1152, e[3]);
await page.selectOption('#slide-layout', 'figure-text');
await page.waitForTimeout(150);
e = await els();
check('layout → figure-text: the shape on the left, the text on the right; the slide\'s split dropped', e[4].x < 400 && e[3].x > 1000, { e3: e[3], e4: e[4], p: await app(async () => (await import('/core/state.js')).state.slides[0].layoutParams) });

// ---------- an element's panel ----------
const select = (id) => app(async (id) => {
    const { state, setSelectedElementIndices } = await import('/core/state.js');
    const i = state.slides[state.currentSlideIndex].elements.findIndex(x => x.id === id);
    setSelectedElementIndices([i], i);
    (await import('/editor/editor.js')).renderEditor();
}, id);
await select(3);
await page.waitForTimeout(150);
const status = await app(() => ({ label: document.querySelector('.layout-status label')?.textContent, slots: [...document.querySelectorAll('[data-layout-op="slot"] option')].map(o => o.value) }));
check('a laid-out text: "In the layout: slot", the slots that take a text', /In the layout/.test(status.label) && status.slots.includes('title') && status.slots.includes('text') && !status.slots.includes('figure'), status);
await page.selectOption('[data-layout-op="slot"]', 'title');
await page.waitForTimeout(150);
e = await els();
check('slot → title: two texts stacked in the title slot', e[3].slot === 'title' && e[3].y < 200 && e[2].y < 200, { e2: e[2], e3: e[3] });
await page.selectOption('[data-layout-op="slot"]', '');
await page.click('[data-layout-op="free"]');
await page.waitForTimeout(150);
e = await els();
const freeLabel = await app(() => document.querySelector('.layout-status')?.textContent.replace(/\s+/g, ' ').trim());
check('Free it: free, its position kept; the panel says so', !e[3].inLayout && e[3].x > 1000 && /Free \(placed by hand\)/.test(freeLabel), { e3: e[3], freeLabel });
gl = await text();
check('…and written with its x / y', /id:3[^\n]*\bx:\d/.test(gl));
await page.click('[data-layout-op="back"]');
await page.waitForTimeout(150);
check('Back to the layout: in it again', (await els())[3].inLayout);

// typing a position: freed, with the note
await page.fill('#prop-x', '1300');
await page.press('#prop-x', 'Tab');
await page.waitForTimeout(150);
e = await els();
const note1 = await app(() => document.querySelector('.layout-note')?.textContent.replace(/\s+/g, ' ').trim());
check('typing X: freed at 1300, a note "Position typed … Back to the layout"', !e[3].inLayout && e[3].x === 1300 && /Position typed/.test(note1) && /Back to the layout/.test(note1), { e3: e[3], note1 });
await page.click('.layout-note [data-layout-back]');
await page.waitForTimeout(150);
check('…the note\'s button: back in the layout', (await els())[3].inLayout);

// ---------- dragging ----------
await app(async () => { (await import('/core/state.js')).state.slides[0].layout = 'text-figure'; (await import('/editor/editor.js')).renderEditor(); });
await page.waitForTimeout(150);
const toScreen = (sx, sy) => app(([sx, sy]) => {
    const c = document.getElementById('slide-canvas').getBoundingClientRect();
    const k = c.width / 1920;
    return [c.left + sx * k, c.top + sy * k];
}, [sx, sy]);
const centreOf = async (id) => { const v = (await els())[id]; return toScreen(v.x + v.w / 2, v.y + v.h / 2); };

// the shape dragged onto the text slot: moves there, the slots shown while dragging
await select(4);
let [px, py] = await centreOf(4);
let [tx, ty] = await toScreen(400, 700);
await page.mouse.move(px, py); await page.mouse.down();
await page.mouse.move((px + tx) / 2, (py + ty) / 2, { steps: 4 });
await page.mouse.move(tx, ty, { steps: 4 });
const during = await app(() => ({ slots: document.querySelectorAll('#slide-canvas .layout-slot').length, on: document.querySelector('#slide-canvas .layout-slot.on span')?.textContent }));
await page.mouse.up();
await page.waitForTimeout(200);
e = await els();
check('while dragging: the slots shown, the one under it highlighted', during.slots === 3 && during.on === 'text', during);
check('dropped on the text slot: it goes there (slot:text), still in the layout', e[4].inLayout && e[4].slot === 'text' && e[4].x < 900, e[4]);
check('…the slots hidden after the drop', !(await app(() => document.querySelector('#slide-canvas .layout-slots'))));

// dropped outside every slot: freed, with the note
[px, py] = await centreOf(4);
[tx, ty] = await toScreen(1700, 1040);
await page.mouse.move(px, py); await page.mouse.down();
await page.mouse.move(tx, ty, { steps: 6 });
const hint = await app(() => document.querySelector('.layout-free-hint')?.textContent);
await page.mouse.up();
await page.waitForTimeout(200);
e = await els();
const note2 = await app(() => document.querySelector('.layout-note')?.textContent.replace(/\s+/g, ' ').trim());
check('dragged outside: a hint "placed by hand (free)"', /free/.test(hint || ''), hint);
check('…dropped: freed where it was dropped, the note', !e[4].inLayout && e[4].x > 1100 && /Dropped outside the slots/.test(note2), { e4: e[4], note2 });
await page.click('.layout-note [data-layout-back]');
await page.waitForTimeout(150);

// with Alt held: never freed
[px, py] = await centreOf(4);
await page.keyboard.down('Alt');
await page.mouse.move(px, py); await page.mouse.down();
await page.mouse.move(tx, ty, { steps: 6 });
await page.mouse.up();
await page.keyboard.up('Alt');
await page.waitForTimeout(200);
e = await els();
check('Alt held, dropped outside: still in the layout, back in its slot', e[4].inLayout && e[4].x < 1300, e[4]);

// the arrow keys: freed
await select(4);
await page.click('#slide-canvas', { position: { x: 2, y: 2 } }).catch(() => {});
await select(4);
await app(() => document.activeElement && document.activeElement.blur());
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(150);
e = await els();
check('nudged with an arrow key: freed', !e[4].inLayout, e[4]);
await app(async () => { const s = (await import('/core/state.js')).state.slides[0]; s.elements.find(x => x.id === 4).inLayout = true; (await import('/editor/editor.js')).renderEditor(); });

// ---------- empty slots, adding into a layout ----------
await app(async () => {
    const { state, setSelectedElementIndices } = await import('/core/state.js');
    state.slides[0].elements = state.slides[0].elements.filter(x => x.id !== 4);
    setSelectedElementIndices([], null);
    (await import('/editor/editor.js')).renderEditor();
});
await page.waitForTimeout(150);
const empty = await app(() => [...document.querySelectorAll('#slide-canvas .layout-empty')].map(n => [n.querySelector('.layout-empty-name').textContent, [...n.querySelectorAll('button')].map(b => b.dataset.slotAdd)]));
check('an empty slot drawn with what it takes (figure: ＋ Figure, ＋ Plot…)', empty.length === 1 && empty[0][0] === 'figure' && empty[0][1].includes('figure'), empty);
await page.click('#slide-canvas .layout-empty [data-slot-add="figure"]');
await page.waitForTimeout(250);
const added = await app(async () => { const s = (await import('/core/state.js')).state.slides[0]; const n = s.elements[s.elements.length - 1]; return { type: n.type, slot: n.slot, inLayout: n.inLayout, x: n.x }; });
check('＋ Figure: a figure in that slot', added.type === 'figure' && added.slot === 'figure' && added.inLayout && added.x > 900, added);
check('…no empty slot left', !(await app(() => document.querySelector('#slide-canvas .layout-empty'))));

// ---------- a slide without a layout: choosing one puts its objects in ----------
await app(async () => (await import('/editor/editor.js')).selectSlide(1));
await page.waitForTimeout(150);
check('a slide without a layout: Layout = None, no empty slots', await app(() => document.querySelector('#slide-layout')?.value === '' && !document.querySelector('.layout-empty')));
await page.selectOption('#slide-layout', 'title-content');
await page.waitForTimeout(150);
const s1 = await app(async () => { const s = (await import('/core/state.js')).state.slides[1]; return { layout: s.layout, el: s.elements.map(x => [x.inLayout, x.y]) }; });
check('Layout → title and content: its shape goes in (the body slot)', s1.layout === 'title-content' && s1.el[0][0] === true && s1.el[0][1] > 200, s1);
await page.selectOption('#slide-layout', '');
await page.waitForTimeout(150);
const s1b = await app(async () => { const s = (await import('/core/state.js')).state.slides[1]; return { layout: s.layout, inLayout: s.elements[0].inLayout, y: s.elements[0].y }; });
check('Layout → None: its objects stay where they are, free', !s1b.layout && !s1b.inLayout && s1b.y > 200, s1b);

// ---------- a new slide: the layout of the one it follows ----------
await app(async () => { const ed = await import('/editor/editor.js'); ed.selectSlide(0); ed.addSlide(); });
await page.waitForTimeout(150);
const newSlide = await app(async () => { const { state } = await import('/core/state.js'); return { layout: state.slides[state.currentSlideIndex].layout, empty: document.querySelectorAll('#slide-canvas .layout-empty').length }; });
check('a new slide after a text-figure slide: text-figure, its 3 slots empty', newSlide.layout === 'text-figure' && newSlide.empty === 3, newSlide);
await page.click('#slide-canvas .layout-empty [data-slot-add="text"]');
await page.waitForTimeout(200);
const firstText = await app(async () => { const { state } = await import('/core/state.js'); const el = state.slides[state.currentSlideIndex].elements[0]; return { slot: el.slot, y: el.y }; });
check('＋ Text in the title slot: placed at the top', firstText.slot === 'title' && firstText.y === 54, firstText);

// ---------- layouts.gl and a master's layouts ----------
const LIB = `.layout {quote} label:"A big quote" margin:10
	.slot {quote} x:"=margin" y:30 width:"=100 - 2*margin" height:40 accepts:text fill:fit
	.slot {who} x:"=margin" y:75 width:"=100 - 2*margin" height:10 accepts:text fill:fit
`;
const lib = await app(async (LIB) => {
    const { applyLibraryText, libraryText } = await import('/core/macros.js');
    const { state } = await import('/core/state.js');
    applyLibraryText('layouts.gl', LIB);
    const { getLayout } = await import('/core/layouts.js');
    const l = getLayout('quote');
    return { label: l && l.label, slots: l && l.slots.map(s => s.name), params: l && l.params, back: libraryText('layouts.gl') };
}, LIB);
check('layouts.gl: a layout of its own (quote, margin:10)', lib.label === 'A big quote' && JSON.stringify(lib.slots) === '["quote","who"]' && lib.params.margin === 10, lib);
check('…written back the same', lib.back.includes('.layout {quote} label:"A big quote" margin:10') && lib.back.includes('\t.slot {quote} x:"=margin" y:30 width:"=100 - 2*margin" height:40 accepts:text fill:fit'), lib.back);
const master = await app(async () => {
    const { state } = await import('/core/state.js');
    const ed = await import('/editor/editor.js');
    ed.editMaster();
    await new Promise(r => setTimeout(r, 100));
    const box = (n) => document.querySelector(`[data-master-layout="${n}"]`);
    box('quote').click();
    box('title').click();
    await new Promise(r => setTimeout(r, 50));
    const m = state.masters[state.editingMasterIndex];
    const layouts = m.layouts;
    ed.exitMaster ? ed.exitMaster() : (state.editingMasterIndex = null);
    ed.selectSlide(0);
    ed.renderEditor();
    await new Promise(r => setTimeout(r, 50));
    const groups = [...document.querySelectorAll('#slide-layout optgroup')].map(g => [g.label, [...g.querySelectorAll('option')].map(o => o.value)]);
    return { layouts, groups };
});
check('a master offering title and quote: layouts:… set', /quote/.test(master.layouts) && /title/.test(master.layouts), master.layouts);
check('…a slide\'s Layout list: the master\'s first, then the others', master.groups.length === 2 && master.groups[0][1].includes('quote') && master.groups[0][1].includes('title') && master.groups[1][1].includes('grid'), master.groups);
gl = await text();
check('…written: .master … layouts:…', /\.master \{[^}]+\} id:\S+ layouts:/.test(gl), gl.split('\n').find(l => l.startsWith('.master')));

// a slide using the library's layout, with its parameter
await app(async () => {
    const { state } = await import('/core/state.js');
    state.slides[1].layout = 'quote';
    state.slides[1].layoutParams = { margin: 20 };
    state.slides[1].elements = [{ type: 'text', id: 90, content: 'To be or not to be', inLayout: true, fontSize: 60 }, { type: 'text', id: 91, content: 'W. S.', inLayout: true, fontSize: 30 }];
    (await import('/editor/editor.js')).selectSlide(1);
});
await page.waitForTimeout(150);
const q = await app(async () => (await import('/core/state.js')).state.slides[1].elements.map(x => [x.x, x.y, x.width]));
check('quote margin:20: the quote 20% in, 60% wide; who at 75%', q[0][0] === 384 && q[0][2] === 1152 && q[1][1] === 810, q);

// ---------- the export ----------
const html = await app(async () => (await import('/export/html.js')).getExportHtmlString({ notes: false }));
check('the export: laid-out elements at their layout positions', /data-glid="90" style="position: absolute; left:384px; top:324px;width:1152px;/.test(html), html.match(/data-glid="90"[^>]{0,120}/)?.[0]);

check('no page errors', errors.length === 0, errors);
console.log(out.join('\n'));
await browser.close();
