// Versions in the editor (editor/versionsUi.js, core/versionView.js):
// a selector per version in the toolbar; the version shown drawn; words
// typed go to it (::lang:fr), settings stay shared unless 🌐 (then ↺
// back); the canvas tags what differs and marks what has no words yet;
// a drag moves a version's own position in it; Project settings →
// Versions adds, renames, reorders and removes, the blocks following.
import { launchBrowser, BASE_URL } from '../helpers.mjs';

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const out = [];
const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' ? ' — ' + x : ''}`);
const app = (fn, arg) => page.evaluate(fn, arg);

const GL = `.project {Versions} glversion:2 width:1920 height:1080 nextid:10
.version {lang} label:Language values:en,fr
.slide {One} id:1
.element.text id:3 x:100 y:80 width:1200 height:120
	The model converges
	::lang:fr
		Le modèle converge
.element.text id:4 x:100 y:400 width:800 height:120
	Not yet
.element.button id:5 x:100 y:700 width:300 height:80
	Go
`;
const open = (gl) => app(async (gl) => { await (await import('/ui/project.js')).openProjectByPath('/x/V/V.gl', gl); }, gl);
const file = () => app(async () => (await import('/tests/e2e/page-api.js')).serializeProject());
const textOf = (id) => app((id) => { const n = document.querySelector(`#slide-canvas [data-element-id="${id}"]`); return n ? n.textContent.trim() : null; }, id);
const choose = async (value) => { await page.selectOption('.version-picker[data-version="lang"]', value); await page.waitForTimeout(250); };
const select = async (id) => { await page.click(`#slide-canvas [data-element-id="${id}"]`, { position: { x: 5, y: 5 } }); await page.waitForTimeout(200); };

await page.goto(`${BASE_URL}/index.html`);
await page.waitForTimeout(300);
await open(GL);
await page.waitForTimeout(500);

// the toolbar's selector
const picker = await app(() => {
    const s = document.querySelector('.version-picker[data-version="lang"]');
    return s ? [...s.options].map(o => o.value + '|' + o.textContent.trim()) : null;
});
check('a selector per version: its values (the default marked) and ＋ Add a language…',
    JSON.stringify(picker) === JSON.stringify(['en|English (en) ·', 'fr|Français (fr)', '__add|＋ Add a language…']), JSON.stringify(picker));
check('the default shown first', (await textOf(3)) === 'The model converges', await textOf(3));

await choose('fr');
check('French chosen: the text in French', (await textOf(3)) === 'Le modèle converge', await textOf(3));
const marks = await app(() => ({
    tag: document.querySelector('#slide-canvas [data-element-id="3"]').dataset.versionTag,
    untranslated: document.querySelector('#slide-canvas [data-element-id="4"]').classList.contains('version-untranslated'),
    count: (document.querySelector('.version-missing-count') || {}).textContent,
}));
check('…tagged FR; a text with no French marked; how many to translate', marks.tag === 'FR' && marks.untranslated && marks.count === '2 to translate', JSON.stringify(marks));
check('choosing is not a change to the file', !(await file()).includes('_versionChoice') && !(await app(async () => (await import('/tests/e2e/page-api.js')).session.isDirty)), '');

// words typed go to French; a setting stays shared
await select(5);
await page.fill('[data-prop="content"]', 'Allez');
await page.waitForTimeout(250);
let gl = await file();
check('a button\'s label typed in French: into ::lang:fr, the English kept', gl.includes('\tGo\n\t::lang:fr\n\t\tAllez'), gl.split('.element.button')[1]);
await page.fill('[data-prop="x"]', '150');
await page.waitForTimeout(250);
gl = await file();
check('…its x: shared (the object\'s own)', /\.element\.button id:5 x:150 /.test(gl) && !gl.includes('::lang:fr x:'), gl.split('.element.button')[1]);

// 🌐 a setting only in French, ↺ back
const pin = await app(() => Boolean(document.querySelector('[data-version-pin="y"]')));
check('the panel: 🌐 on a shared setting, not on the words', pin && !(await app(() => Boolean(document.querySelector('[data-version-pin="content"]')))), '');
await page.click('[data-version-pin="y"]');
await page.waitForTimeout(250);
await page.fill('[data-prop="y"]', '650');
await page.waitForTimeout(250);
gl = await file();
check('🌐 then a value: written in ::lang:fr, the shared one kept', /::lang:fr y:650/.test(gl) && /\.element\.button id:5 x:150 y:700 /.test(gl), gl.split('.element.button')[1]);
const tagged = await app(() => Boolean(document.querySelector('.version-field-tag') && document.querySelector('[data-version-reset="y"]')));
check('…the field tagged FR with a ↺', tagged, '');

// a drag in French moves the French position
const before = await app(async () => { const { state } = await import('/tests/e2e/page-api.js'); return state.slides[0].elements.find(e => e.id === 5).y; });
const box = await page.locator('#slide-canvas [data-element-id="5"]').boundingBox();
await page.mouse.move(box.x + 20, box.y + 20);
await page.mouse.down();
await page.mouse.move(box.x + 20, box.y + 60, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(250);
const moved = await app(async () => {
    const { state } = await import('/tests/e2e/page-api.js');
    const el = state.slides[0].elements.find(e => e.id === 5);
    return { shared: el.y, fr: el.versions[0].params.y };
});
check('a drag in French: the French y moves, the shared one stays', moved.shared === before && moved.fr > 650, JSON.stringify(moved));

await page.click('[data-version-reset="y"]');
await page.waitForTimeout(250);
gl = await file();
check('↺: back to the shared value (the block keeps only the words)', !/::lang:fr y:/.test(gl) && gl.includes('\t::lang:fr\n\t\tAllez'), gl.split('.element.button')[1]);

await choose('en');
check('back in English: the English words', (await textOf(5)) === 'Go' && (await textOf(3)) === 'The model converges', await textOf(5));
check('…no tags in the default', !(await app(() => document.querySelector('#slide-canvas [data-version-tag]'))), '');

// Project settings → Versions
await app(async () => (await import('/ui/projectSettings.js')).openProjectSettings('versions'));
await page.waitForTimeout(200);
const rows = await app(() => [...document.querySelectorAll('[data-version-value="lang"]')].map(i => i.value));
check('Project settings → Versions: the values', JSON.stringify(rows) === '["en","fr"]', JSON.stringify(rows));
await page.selectOption('[data-new-value="lang"]', 'es');
await page.click('[data-settings-action="version-add-value"][data-version="lang"]');
await page.waitForTimeout(200);
check('＋ a language: declared', (await file()).includes('.version {lang} label:Language values:en,fr,es'), (await file()).split('\n')[1]);
await page.fill('[data-version-value="lang"][data-old="fr"]', 'fr-CA');
await page.locator('[data-version-value="lang"][data-old="fr"]').dispatchEvent('change');
await page.waitForTimeout(200);
gl = await file();
check('a value renamed: the objects\' blocks follow', gl.includes('values:en,fr-CA,es') && gl.includes('::lang:fr-CA') && !gl.includes('::lang:fr\n'), gl.slice(0, 300));
await page.click('[data-settings-action="version-up"][data-value="es"]');
await page.waitForTimeout(200);
check('↑: reordered', (await file()).includes('values:en,es,fr-CA'), (await file()).split('\n')[1]);
await page.click('[data-settings-action="version-remove-value"][data-value="fr-CA"]');
await page.waitForTimeout(150);
const asking = await app(() => document.querySelector('[data-settings-action="version-remove-value"][data-value="fr-CA"]').textContent);
await page.click('[data-settings-action="version-remove-value"][data-value="fr-CA"]');
await page.waitForTimeout(200);
gl = await file();
check('✕ asks once (how many objects), then removes the value and its blocks', asking.includes('Remove (2)') && gl.includes('values:en,es') && !gl.includes('::lang:'), asking);

// another kind
await page.fill('[data-new-version-name]', 'audience');
await page.fill('[data-new-version-label]', 'Audience');
await page.fill('[data-new-version-values]', 'general, expert');
await page.click('[data-settings-action="version-add-other"]');
await page.waitForTimeout(250);
const pickers = await app(() => [...document.querySelectorAll('.version-picker')].map(s => s.dataset.version));
check('another kind of version: declared, its own selector', (await file()).includes('.version {audience} label:Audience values:general,expert') && JSON.stringify(pickers) === '["lang","audience"]', JSON.stringify(pickers));
await page.click('[data-settings-action="version-remove"][data-version="audience"]');
await page.click('[data-settings-action="version-remove"][data-version="audience"]');
await page.waitForTimeout(200);
check('Remove (twice): gone', !(await file()).includes('.version {audience}'), '');

console.log(out.join('\n'));
console.log('--- errors ---\n' + (errors.join('\n') || '(none)'));
await browser.close();
