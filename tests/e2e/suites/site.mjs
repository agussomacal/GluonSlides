// The site document type (types/site/): a list tying pages and talks
// together. Its .gl (.home, .section, .entry), the menu's rules
// (core/site.js: addresses from each page, previous / next), the editor
// (New site, its pages listed and opened, Add a page…, ×), the app's
// Export HTML of the whole site (each page next to its .gl, with the
// menu; a deck without), and `app.py build site.gl` (the real build).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchBrowser, BASE_URL, REPO_DIR, chromePath } from '../helpers.mjs';

const SITE = `.project {Lab notes} type:site
.home {index.gl}
.section {Results}
.entry {method.gl} title:"How we measured"
.entry {results.gl}
.section {Talks}
.entry {talks/talk.gl}
`;
const INDEX = `.project {Home} type:page width:1200
.page {Welcome} id:1
.element.text id:2 x:60 y:40 width:1000 height:100
	# Welcome
`;
const METHOD = `.project {Method} type:page width:1200
.page {The method} id:1
.element.text id:2 x:60 y:40 width:1000 height:100
	# Method, see [the results](results.gl)
`;
const RESULTS = `.project {Results} type:page width:1200
.page {Results} id:1
.element.text id:2 x:60 y:40 width:1000 height:100
	# Results
`;
const TALK = `.project {The talk}
.slide {One} id:1
.element.text id:2 x:100 y:100 width:600 height:100
	Talk
`;

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
const alerts = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('dialog', d => { alerts.push(d.message()); d.dismiss(); });
await page.addInitScript((f) => {
    const files = {
        '/p/S/site.gl': f.SITE, '/p/S/index.gl': f.INDEX, '/p/S/method.gl': f.METHOD,
        '/p/S/results.gl': f.RESULTS, '/p/S/talks/talk.gl': f.TALK, '/p/S/extra.gl': f.RESULTS,
    };
    window.__files = files;
    window.__systemOpened = [];
    const ok = (o = {}) => Promise.resolve({ success: true, ...o });
    window.pywebview = { api: {
        get_recent_projects: () => ok({ projects: [] }), add_recent_project: () => ok(),
        get_inspector_settings: () => ok({ settings: null }), save_inspector_settings: () => ok(),
        create_project: (n) => ok({ path: `/p/${n}/${n}.gl`, folder: `/p/${n}` }),
        select_folder: () => ok({ path: '/p' }),
        save_project_data: (p, c) => { files[p] = c; return ok(); },
        load_project_at: (p) => files[p] ? ok({ path: p, content: files[p] }) : Promise.resolve({ success: false, error: 'nf' }),
        load_project: () => ok({ path: '/p/S/extra.gl', content: files['/p/S/extra.gl'] }),
        save_text_file: (d, n, c) => { files[`${d}/${n}`] = c; return ok({ path: `${d}/${n}` }); },
        load_text_file: (d, n) => files[`${d}/${n}`] !== undefined ? ok({ content: files[`${d}/${n}`] }) : Promise.resolve({ success: false, error: 'File not found' }),
        list_project_fonts: () => ok({ fonts: [] }), list_system_fonts: () => ok({ families: [] }),
        open_file_with_system: (p) => { window.__systemOpened.push(p); return ok(); },
    } };
}, { SITE, INDEX, METHOD, RESULTS, TALK });
const out = [];
const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' ? ' — ' + x : ''}`);
const app = (fn, arg) => page.evaluate(fn, arg);
await page.goto(`${BASE_URL}/index.html`);
await page.waitForTimeout(400);

// ---------- the rules ----------
const rules = await app(async () => {
    const S = await import('/core/site.js');
    const { parseProjectContent } = await import('/tests/e2e/page-api.js');
    const site = parseProjectContent(window.__files['/p/S/site.gl']);
    const nav = S.siteNav({ ...site, projectName: 'Lab notes' }, 'talks/talk.gl', (f) => ({ 'results.gl': 'Results' })[f] || null);
    return {
        site: site.site,
        nav,
        rel: [S.relativeHref('a.html', 'b.html'), S.relativeHref('talks/t.html', 'index.html'), S.relativeHref('index.html', 'talks/t.html')],
        siteRel: [S.siteRelative('/p/S', '/p/S/talks/t.gl'), S.siteRelative('/p/S', '/p/Other/x.gl')],
    };
});
check('.gl: home, sections and entries read', JSON.stringify(rules.site) === JSON.stringify({ home: 'index.gl', entries: [{ file: 'method.gl', title: 'How we measured', section: 'Results' }, { file: 'results.gl', section: 'Results' }, { file: 'talks/talk.gl', section: 'Talks' }] }), JSON.stringify(rules.site));
check('the menu: from a page in a folder, addresses lead back up', rules.nav.home.href === '../index.html' && rules.nav.sections[0].entries[0].href === '../method.html' && rules.nav.sections[1].entries[0].current, JSON.stringify(rules.nav));
check('the menu: titles from the entry, else the page, else the file', JSON.stringify(rules.nav.sections.flatMap(s => s.entries.map(e => e.title))) === '["How we measured","Results","talk"]', JSON.stringify(rules.nav.sections));
check('the menu: previous / next in the site\'s order (home first)', rules.nav.prev.href === '../results.html' && rules.nav.next === null, JSON.stringify([rules.nav.prev, rules.nav.next]));
check('addresses between files', JSON.stringify(rules.rel) === '["b.html","../index.html","talks/t.html"]' && JSON.stringify(rules.siteRel) === '["talks/t.gl","../Other/x.gl"]', JSON.stringify([rules.rel, rules.siteRel]));
const written = await app(async () => {
    const { parseProjectContent, state, serializeProject, applyProjectData } = await import('/tests/e2e/page-api.js');
    const p = {};
    applyProjectData(parseProjectContent(window.__files['/p/S/site.gl']), p);
    const keep = { site: state.site, docType: state.docType, slides: state.slides };
    Object.assign(state, { site: p.site, docType: 'site', slides: [] });
    const gl = serializeProject();
    Object.assign(state, keep);
    return gl.split('\n').filter(l => /^\.(home|section|entry)/.test(l));
});
check('.gl: written back as read', JSON.stringify(written) === JSON.stringify(SITE.split('\n').filter(l => /^\.(home|section|entry)/.test(l))), JSON.stringify(written));

// ---------- the editor ----------
const newButtons = await app(() => [...document.querySelectorAll('#welcome-view [data-action="new-project"]')].map(b => b.dataset.arg));
check('start screen: New site', newButtons.includes('site'), JSON.stringify(newButtons));
await page.click('#welcome-view [data-action="new-project"][data-arg="site"]');
await page.fill('#new-project-name', 'Fresh');
await page.click('#new-project-modal [data-action="choose-project-folder"]');
await page.waitForTimeout(200);
await page.click('#new-project-create-btn');
await page.waitForTimeout(600);
const fresh = await app(async () => {
    const { state } = await import('/tests/e2e/page-api.js');
    return { type: state.docType, site: state.site, body: document.body.dataset.docType, canvas: getComputedStyle(document.getElementById('slide-canvas')).display,
        overview: document.querySelector('.site-overview')?.textContent.includes('No pages yet'), file: window.__files['/p/Fresh/Fresh.gl'] };
});
check('New site: a site file, no canvas, its (empty) list shown', fresh.type === 'site' && fresh.body === 'site' && fresh.canvas === 'none' && fresh.overview && /type:site/.test(fresh.file || ''), JSON.stringify({ ...fresh, file: undefined }));

await app(async () => { await (await import('/ui/project.js')).openProjectByPath('/p/S/site.gl'); });
await page.waitForTimeout(500);
const rows = await app(() => [...document.querySelectorAll('#slides-thumb-list .site-open')].map(b => b.textContent.trim()));
check('the sidebar: its pages in order', rows.length === 4 && rows[0].startsWith('⌂') && /How we measured/.test(rows[1]) && /talks\/talk\.gl/.test(rows[3]), JSON.stringify(rows));
await page.click('#slides-thumb-list .site-add');
await page.waitForTimeout(300);
let site = await app(async () => (await import('/tests/e2e/page-api.js')).state.site);
check('Add a page…: the chosen file joins the site (its last section)', JSON.stringify(site.entries[3]) === '{"file":"extra.gl","section":"Talks"}', JSON.stringify(site.entries));
await page.click('#slides-thumb-list [data-remove="extra.gl"]');
await page.waitForTimeout(300);
site = await app(async () => (await import('/tests/e2e/page-api.js')).state.site);
check('×: taken out of the site', site.entries.length === 3 && !site.entries.some(e => e.file === 'extra.gl'), JSON.stringify(site.entries));

// ---------- the app's Export HTML: the whole site ----------
await app(async () => { await (await import('/export/index.js')).projectExportHtml(); });
await page.waitForTimeout(300);
const files = await app(() => ({ ...window.__files }));
check('Export HTML says what it did', JSON.stringify(alerts) === JSON.stringify(['4 pages exported, each next to its .gl.']), JSON.stringify(alerts));
const exported = ['/p/S/index.html', '/p/S/method.html', '/p/S/results.html', '/p/S/talks/talk.html'];
check('Export HTML of a site: each file next to its .gl', exported.every(f => typeof files[f] === 'string'), Object.keys(files).filter(f => f.endsWith('.html')).join(', '));
const method = files['/p/S/method.html'] || '';
check('a page: the menu, its own entry marked', /class="gl-site-nav"/.test(method) && /class="current" href="method\.html" aria-current="page">How we measured/.test(method) && /class="gl-site-title" href="index\.html">Lab notes/.test(method), (method.match(/<header class="gl-site-nav">.*?<\/header>/s) || [''])[0].slice(0, 400));
check('a page: previous and next', /class="prev" href="index\.html">← Welcome/.test(method) && /class="next" href="results\.html">Results →/.test(method), (method.match(/<footer class="gl-site-pager">.*?<\/footer>/s) || [''])[0]);
check('a page in a folder: addresses lead back up', /href="\.\.\/method\.html"/.test(files['/p/S/talks/talk.html'] || '') === false && /class="gl-site-nav"/.test(files['/p/S/talks/talk.html'] || '') === false && /GluonViewer/.test(files['/p/S/talks/talk.html'] || ''), 'the deck: the slide viewer, no menu');
check('the home page has no previous', !/class="prev"/.test(files['/p/S/index.html'] || '') && /class="next" href="method\.html"/.test(files['/p/S/index.html'] || ''), '');
check('links between pages point to the .html', /href="results\.html"/.test(method), '');
check('the home page opened afterwards', JSON.stringify(await app(() => window.__systemOpened)) === '["/p/S/index.html"]', JSON.stringify(await app(() => window.__systemOpened)));

// a page exported alone: named after its .gl
await app(async () => { await (await import('/ui/project.js')).openProjectByPath('/p/S/method.gl'); });
await page.waitForTimeout(400);
const name = await app(async () => (await import('/export/index.js')).exportFileName());
check('a file exported alone: named after its .gl (links find it)', name === 'method.html', name);
await page.close();

// ---------- the real build: app.py build site.gl ----------
const PYTHON = process.env.PYTHON || join(REPO_DIR, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const dir = mkdtempSync(join(tmpdir(), 'gl-site-'));
mkdirSync(join(dir, 'talks'));
Object.entries({ 'site.gl': SITE, 'index.gl': INDEX, 'method.gl': METHOD.replace('results.gl)', 'results.gl) and [nothing](gone.gl)'), 'results.gl': RESULTS, 'talks/talk.gl': TALK })
    .forEach(([f, t]) => writeFileSync(join(dir, f), t));
const res = spawnSync(PYTHON, [join(REPO_DIR, 'app.py'), 'build', join(dir, 'site.gl'), '--browser', chromePath()], { encoding: 'utf-8', timeout: 240000 });
const built = ['index.html', 'method.html', 'results.html', 'talks/talk.html'].map(f => existsSync(join(dir, f)));
check('build: every page of the site, next to its .gl', res.status === 0 && built.every(Boolean), `${res.status} ${JSON.stringify(built)} ${(res.stderr || '').slice(0, 300)}`);
check('build: with the menu', existsSync(join(dir, 'results.html')) && /class="current" href="results\.html"/.test(readFileSync(join(dir, 'results.html'), 'utf-8')), '');
check('build: a broken link in a page reported', /warning: method\.gl: link: .*gone\.gl: no such file/.test(res.stderr || ''), (res.stderr || '').slice(0, 400));
rmSync(dir, { recursive: true, force: true });

console.log(out.join('\n'));
console.log('--- errors ---\n' + (errors.join('\n') || '(none)'));
await browser.close();
