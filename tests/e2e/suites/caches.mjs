// The editor's drawing caches (core/caches.js): thumbnails kept, typeset
// texts kept, pictures drawn by a blob: address; the switch that turns
// them off (Ctrl+K "Draw without caches"), remembered. What invalidates
// them (core/events.js), and another project closing the source view.
import { launchBrowser, BASE_URL } from '../helpers.mjs';

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const out = [];
const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' ? ' — ' + JSON.stringify(x) : ''}`);
const app = (fn, arg) => page.evaluate(fn, arg);

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const GL = `.project {Caches} version:2 width:1920 height:1080 grid:0 nextid:80
.slide {One} id:1
.element.text id:2 x:100 y:100 width:800 height:100 fontSize:40
	Euler: $e^{i\\pi} + 1 = 0$
.element.figure id:3 x:1000 y:100 width:400 height:300 filePath:figures/dot.png
.slide {Two} id:4
.element.text id:5 x:100 y:100 width:800 height:100 fontSize:40
	Euler: $e^{i\\pi} + 1 = 0$
`;
await page.goto(`${BASE_URL}/index.html`);
await app(async ({ gl, png }) => {
    await (await import('/ui/project.js')).openSampleProject();
    const { applyProjectData, parseProjectContent } = await import('/tests/e2e/page-api.js');
    (await import('/elements/figure/figure.js')).rememberFigureSource('figures/dot.png', png);
    applyProjectData(parseProjectContent(gl));
    (await import('/tests/e2e/editor-api.js')).selectSlide(0);
}, { gl: GL, png: PNG });
await page.waitForTimeout(400);

const look = () => app(() => ({
    src: document.querySelector('#slide-canvas [data-element-id="3"] img')?.getAttribute('src') || '',
    math: document.querySelectorAll('#slide-canvas .katex').length,
    thumbs: [...document.querySelectorAll('.thumb-container .thumb-canvas-scaler')].map(s => s.childElementCount),
}));

let l = await look();
check('a picture on the canvas: drawn by a blob: address (not the data, megabytes long)', l.src.startsWith('blob:'), l.src.slice(0, 30));
check('…the math typeset', l.math === 1, l.math);
check('the thumbnails drawn', l.thumbs.length === 2 && l.thumbs.every(n => n > 0), l.thumbs);
const html = await app(async () => (await import('/export/html.js')).getExportHtmlString());
check('an export embeds the picture itself (no blob: address)', html.includes(PNG) && !html.includes('blob:'));

// the same thumbnail node kept when nothing it shows changed
const kept = await app(async () => {
    const node = () => document.querySelector('.thumb-container[data-slide-id="4"] .thumb-canvas-scaler');
    const before = node();
    (await import('/tests/e2e/editor-api.js')).selectSlide(0);
    return before === node();
});
check('a render: a thumbnail whose slide did not change is kept, not drawn again', kept);
const redrawn = await app(async () => {
    const { state } = await import('/tests/e2e/page-api.js');
    const node = () => document.querySelector('.thumb-container[data-slide-id="4"] .thumb-canvas-scaler');
    const before = node();
    state.slides[1].elements[0].content = 'Changed';
    (await import('/tests/e2e/editor-api.js')).renderEditor();
    return { replaced: before !== node(), text: node().textContent };
});
check('…and drawn again when it did', redrawn.replaced && redrawn.text.includes('Changed'), redrawn);

// off
await page.keyboard.press('Control+k');
await page.waitForTimeout(200);
await page.keyboard.type('without caches');
await page.waitForTimeout(300);
const offered = await app(() => [...document.querySelectorAll('.palette-item, [class*="palette"] li, [class*="palette"] [role="option"]')].map(n => n.textContent).find(t => /without caches/i.test(t)) || '');
check('Ctrl+K offers "Draw without caches"', Boolean(offered), offered);
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
l = await look();
const stored = await app(() => localStorage.getItem('gluon.noCaches'));
check('off: the picture drawn by its data, as before', l.src.startsWith('data:image/png'), l.src.slice(0, 30));
check('…the slide still drawn (math, thumbnails)', l.math === 1 && l.thumbs.every(n => n > 0), l);
check('…remembered on this computer', stored === '1', stored);
const again = await app(async () => {
    const node = () => document.querySelector('.thumb-container[data-slide-id="4"] .thumb-canvas-scaler');
    const before = node();
    (await import('/tests/e2e/editor-api.js')).selectSlide(1);
    return before !== node();
});
check('…every render draws the thumbnails again', again);
// on again
await app(async () => { const c = await import('/core/caches.js'); c.setCachesOn(true); (await import('/tests/e2e/editor-api.js')).selectSlide(0); });
await page.waitForTimeout(300);
l = await look();
check('on again: the blob: address back, the switch forgotten', l.src.startsWith('blob:') && await app(() => localStorage.getItem('gluon.noCaches')) === null);

// what the editor's parts tell each other (core/events.js)
const events = await app(async () => {
    const { EVENT, emit } = await import('/core/events.js');
    const node = () => document.querySelector('.thumb-container[data-slide-id="4"] .thumb-canvas-scaler');
    (await import('/tests/e2e/editor-api.js')).selectSlide(0);
    const a = node();
    emit(EVENT.slideEdited); // a panel edited the current slide: the other thumbnails stay
    (await import('/tests/e2e/editor-api.js')).renderEditor();
    const kept = node() === a;
    emit(EVENT.filesRead); // files read: every drawing may differ, the thumbnails in view drawn again
    await new Promise(r => setTimeout(r, 50));
    const redrawn = node() !== a;
    let unknown = false;
    try { emit('no-such-event'); } catch (e) { unknown = true; }
    return { kept, redrawn, unknown };
});
check('a panel\'s edit of the current slide: the other thumbnails kept', events.kept, events);
check('files read (data, pictures): the thumbnails in view drawn again', events.redrawn, events);
check('an event not in core/events.js: refused', events.unknown);
await app(async () => { const m = await import('/editor/inspector/index.js'); if (!m.isGlInspectorOpen()) m.toggleGlInspector(); });
await page.waitForTimeout(200);
const openBefore = await app(async () => (await import('/editor/inspector/index.js')).isGlInspectorOpen());
await app(async () => (await import('/ui/project.js')).openSampleProject());
await page.waitForTimeout(300);
const openAfter = await app(async () => (await import('/editor/inspector/index.js')).isGlInspectorOpen());
check('another project opened: the source view closes (it showed the previous one)', openBefore && !openAfter, { openBefore, openAfter });

console.log(out.join('\n'));
console.log('--- errors ---\n' + (errors.join('\n') || '(none)'));
await browser.close();
