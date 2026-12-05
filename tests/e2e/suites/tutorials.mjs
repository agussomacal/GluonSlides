// The page and site tutorials (ui/tutorialPage.js, ui/tutorialSite.js;
// opened by ui/project.js openPageTutorial / openSiteTutorial from Help
// and the start screen): each a valid file of its kind, its links going
// somewhere, laid out within a phone's width, exported without warnings.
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
    window.__files = files;
    window.__recents = [];
    const ok = (o = {}) => Promise.resolve({ success: true, ...o });
    window.pywebview = { api: {
        get_recent_projects: () => ok({ projects: [] }), add_recent_project: (n, p) => { window.__recents.push(p); return ok(); },
        get_inspector_settings: () => ok({ settings: null }), save_inspector_settings: () => ok(),
        scratch_folder: (f) => { Object.entries(f).forEach(([k, v]) => { files[`/tmp/gluon-tutorial-t/${k}`] = v; }); return ok({ folder: '/tmp/gluon-tutorial-t' }); },
        save_project_data: (p, c) => { files[p] = c; return ok(); },
        load_project_at: (p) => files[p] ? ok({ path: p, content: files[p] }) : Promise.resolve({ success: false, error: 'nf' }),
        save_text_file: (d, n, c) => { files[`${d}/${n}`] = c; return ok({ path: `${d}/${n}` }); },
        load_text_file: (d, n) => files[`${d}/${n}`] !== undefined ? ok({ content: files[`${d}/${n}`] }) : Promise.resolve({ success: false, error: 'File not found' }),
        list_project_fonts: () => ok({ fonts: [] }), list_system_fonts: () => ok({ families: [] }),
    } };
});
await page.goto(`${BASE_URL}/index.html`);
await page.waitForTimeout(400);

// ---------- the page tutorial (Help → Tutorial: a page) ----------
await page.click('[data-action="help"][data-arg="tutorial-menu"]');
await page.waitForTimeout(150);
await page.click('#gl-context-menu.open button:has-text("A page")');
await page.waitForTimeout(600);
const pt = await app(async () => {
    const { state } = await import('/tests/e2e/page-api.js');
    const els = state.slides[0].elements;
    const names = new Set(els.filter(e => e.name).map(e => e.name));
    const links = els.flatMap(e => [e.link, ...String(e.content || '').matchAll(/\]\((#[^)]+)\)/g)].map(m => (Array.isArray(m) ? m[1] : m))).filter(Boolean);
    const { narrowLayout } = await import('/core/reflow.js');
    const n = narrowLayout(state.slides[0], state);
    return { type: state.docType, name: state.projectName, path: state.projectPath, folder: state.projectFolder,
        outline: [...document.querySelectorAll('.page-outline-item')].map(b => b.textContent.trim()),
        minimap: Boolean(document.querySelector('.page-minimap')),
        types: [...new Set(els.map(e => e.type))].sort().join(','), steps: els.filter(e => Number(e.step) > 1).length,
        badLinks: links.filter(l => !names.has(l.replace(/^#/, ''))),
        wide: [...n.boxes.values()].filter(b => b.x + b.width * (b.scale || 1) > n.width + 0.5).length };
});
check('the page tutorial: a page, in the editor, not saved (a temporary folder for exports)', pt.type === 'page' && pt.name === 'Page tutorial' && !pt.path && pt.folder === '/tmp/gluon-tutorial-t' && pt.minimap, JSON.stringify(pt));
check('…its parts in the outline', pt.outline[0] === 'A page, by doing' && ['Moving around', 'Appearing as you scroll', 'Side by side, a column on a phone', 'Links and buttons', 'Preview and export', 'The end'].every(t => pt.outline.includes(t)), JSON.stringify(pt.outline));
check('…a button, a glue, a plot and a slider, what appears on scroll, a scroll stepper', ['button', 'glue', 'plot', 'slider', 'shape', 'stepper', 'text'].every(t => pt.types.split(',').includes(t)) && pt.steps === 4, pt.types);
check('…its links go to objects it names', pt.badLinks.length === 0, JSON.stringify(pt.badLinks));
check('…laid out within a phone\'s width', pt.wide === 0, String(pt.wide));
const pageExport = await app(async () => (await import('/export/html.js')).getExportHtmlString());
check('…exported (one page, with its narrow layout)', /class="slide gl-page"/.test(pageExport) && /gl-narrow >/.test(pageExport), '');

// ---------- the site tutorial (Help → Tutorial: a site) ----------
await app(async () => (await import('/ui/help.js')).runHelp('tutorial-site'));
await page.waitForTimeout(800);
const st = await app(async () => {
    const { state } = await import('/tests/e2e/page-api.js');
    return { type: state.docType, path: state.projectPath, items: state.site.items.map(i => i.kind === 'section' ? `[${i.name}]` : `${i.kind === 'home' ? '⌂' : ''}${i.file}`).join(' '),
        cards: document.querySelectorAll('.site-overview .site-entry:not(.missing)').length, said: document.getElementById('save-indicator').textContent };
});
check('the site tutorial: written in a temporary folder, its site.gl opened', st.type === 'site' && st.path === '/tmp/gluon-tutorial-t/site.gl' && st.items === '⌂index.gl [Pages] menu.gl preview.gl talk.gl', JSON.stringify(st));
check('…its cards, and what to do first', st.cards === 4 && /Start here/.test(st.said), JSON.stringify(st));
const files = await app(async () => {
    const { parseProjectContent } = await import('/tests/e2e/page-api.js');
    return Object.entries(window.__files).filter(([f]) => f.endsWith('.gl')).map(([f, t]) => { try { const p = parseProjectContent(t); return [f, p.docType || 'slides']; } catch (e) { return [f, 'error: ' + e.message]; } });
});
check('…every file valid: pages, a talk', JSON.stringify(Object.fromEntries(files)) === JSON.stringify({ '/tmp/gluon-tutorial-t/site.gl': 'site', '/tmp/gluon-tutorial-t/index.gl': 'page', '/tmp/gluon-tutorial-t/menu.gl': 'page', '/tmp/gluon-tutorial-t/preview.gl': 'page', '/tmp/gluon-tutorial-t/talk.gl': 'slides' }), JSON.stringify(files));
await app(async () => { await (await import('/ui/project.js')).openProjectByPath('/tmp/gluon-tutorial-t/menu.gl'); });
await page.waitForTimeout(400);
const recents = await app(() => window.__recents);
check('…not a recent: neither the site nor its pages opened', recents.length === 0, JSON.stringify(recents));
await app(async () => { await (await import('/ui/project.js')).openProjectByPath('/tmp/gluon-tutorial-t/site.gl'); });
await page.waitForTimeout(400);
const bundle = await app(async () => { const r = await (await import('/export/index.js')).bundleOpenProject(); return { files: r.files.map(f => f.file), warnings: r.warnings }; });
check('…exported as one file: every page and the talk, no link going nowhere', JSON.stringify(bundle.files) === '["index.gl","menu.gl","preview.gl","talk.gl"]' && bundle.warnings.length === 0, JSON.stringify(bundle));

// ---------- their texts fit their boxes ----------
const over = await app(async () => {
    const { PAGE_TUTORIAL_GL } = await import('/ui/tutorialPage.js');
    const { SITE_TUTORIAL_FILES } = await import('/ui/tutorialSite.js');
    const { parseProjectContent } = await import('/tests/e2e/page-api.js');
    const { textHeight } = await import('/core/layouts.js');
    const found = [];
    Object.entries({ page: PAGE_TUTORIAL_GL, ...SITE_TUTORIAL_FILES }).filter(([n]) => n !== 'site.gl').forEach(([name, text]) => {
        const p = parseProjectContent(text);
        p.slides.forEach(sl => sl.elements.filter(e => e.type === 'text').forEach(e => {
            const h = textHeight(e, e.width, p);
            if (h > e.height + 4) found.push(`${name}#${e.id}: ${h} > ${e.height}`);
        }));
    });
    return found;
});
check('the tutorials\' texts fit their boxes (measured as drawn)', over.length === 0, JSON.stringify(over));

// ---------- Help: the three ----------
const helpItems = await app(() => [...document.querySelectorAll('#help-menu [data-help^="tutorial"]')].map(b => b.dataset.help));
check('the ? menu: a tutorial for each kind of file', JSON.stringify(helpItems) === '["tutorial","tutorial-page","tutorial-site"]', JSON.stringify(helpItems));

console.log(out.join('\n'));
console.log('--- errors ---\n' + (errors.join('\n') || '(none)'));
await browser.close();
