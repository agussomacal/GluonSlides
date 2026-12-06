// ============================================================
// types/slides/export.js — Slides exported (export/doctypes.js): the
// deck as one HTML file — every slide (long reference lists continued on
// extra pages), each object in each version, the speaker notes, and the
// slide viewer (present/viewer.js: keys, builds, presenter view,
// printing one page per build step for the vector PDF). The same file
// is what the app's Present mode shows. What every type shares (math,
// fonts, the versions' menu, the live script) comes from export/html.js.
// ============================================================

import { state } from '../../core/state.js';
import { escapeHtml, exportElementMarkup } from '../../core/render.js';
import { elementStep, elementUntil, slideStepCount } from '../../core/steps.js';
import { expandSlides } from '../../core/bibPages.js';
import { masterFor } from '../../core/masters.js';
import { withSlideContext, invalidateNumbering } from '../../core/fields.js';
import { startingVariables } from '../../core/variables.js';
import { applyFormulas, syncThemeColors } from '../../core/bindings.js';
import { slideSkipped, slideNotes } from '../../core/versionTexts.js';
import { linksScript } from '../../export/links.js';
import { comboKey, withEachCombo, mergeVariants } from '../../export/versions.js';
import { registerDocExport } from '../../export/doctypes.js';

/** One slide's opening tag (its elements: slideParts). */
function slideOpen(slide, idx, source, p) {
    const bg = p.isDarkMode ? '#1e293b' : '#ffffff';
    const style = `width: ${p.slideWidth}px; height: ${p.slideHeight}px;`
        + `background: ${bg}; position: absolute;`
        + `box-shadow: 0 25px 50px rgba(0,0,0,0.5); border-radius: 4px; overflow: hidden;`;
    // data-source: the slide in the project (continuation pages share it).
    return `<div class="slide ${idx === 0 ? 'active' : ''}" id="slide-${idx}" data-source="${source}" data-steps="${slideStepCount(slide)}" style="${style}">`;
}

/** One slide's elements (its master's underneath), one markup each; those that build up marked with data-step. */
function slideParts(slide, p) {
    const parts = [];
    // The master underneath (always visible: master elements have no steps).
    const master = masterFor(slide, p);
    if (master) master.elements.forEach(el => { parts.push(exportElementMarkup(el, p)); });
    (slide.elements || []).forEach(el => {
        const html = exportElementMarkup(el, p);
        const n = elementStep(el);
        const until = elementUntil(el);
        // data-step: appears at that step; data-until: gone after that step
        const attrs = `${n > 1 ? `data-step="${n}" ` : ''}${until !== null ? `data-until="${until}" ` : ''}`;
        parts.push(attrs ? html.replace(/^<div /, `<div ${attrs}`) : html);
    });
    return parts;
}

/** The deck's HTML (export/doctypes.js html: shared from export/html.js, opts its options). */
async function deckHtml(p, shared, { startSlide = 0, startAt = null, startStep = 1, mode = 'audience', notes = true, site = null } = {}) {
    const { katexCss, textStyles, fontCss, versionsCss, list, menu, langKey } = shared;
    const viewerJs = await shared.fetchText('present/viewer.js', 'the slide viewer');

    // Slides as presented: long reference lists continue on extra pages.
    invalidateNumbering(p);
    const pages = expandSlides(p);
    // In each version: formula-driven settings at the starting values (sliders move them from there);
    // fields (\slidenumber ...) count the slides as presented.
    // A slide skipped in a version (hidden:yes) is not in it: not counted, its notes none.
    const perCombo = withEachCombo(p, list, () => {
        applyFormulas(startingVariables(p), p);
        const shown = pages.map(page => !slideSkipped(page.slide, p));
        const total = shown.filter(Boolean).length;
        let number = 0;
        return {
            shown,
            notes: pages.map((page, idx) => (notes && shown[idx] ? slideNotes(page.slide, p) : '')),
            parts: pages.map((page, idx) => (shown[idx]
                ? withSlideContext({ source: page.source, number: ++number, total }, () => slideParts(page.slide, p))
                : [])),
        };
    });
    const slidesMarkup = pages.map((page, idx) => {
        // in some versions only: tagged with those (export/versions.js), the viewer skips it in the others
        const inCombos = list.filter((c, ci) => perCombo[ci].shown[idx]).map(comboKey);
        let open = slideOpen(page.slide, idx, page.source, p);
        if (inCombos.length < list.length) open = open.replace(/^<div /, `<div data-glv="${escapeHtml(inCombos.join(' '))}" `);
        return open + mergeVariants(perCombo.map(c => c.parts[idx]), list).join('') + '</div>';
    }).join('');
    // back to the values the editor shows (another project: the engine's theme back to the open one's)
    if (p === state) applyFormulas(); else syncThemeColors();
    const liveJs = await shared.liveScript(/data-glslider|data-glinput|data-gl-plot|data-glbind|data-glanim/.test(slidesMarkup), /&quot;lang&quot;:&quot;matplotlib&quot;/.test(slidesMarkup));
    // Speaker notes for the presenter view; "<" escaped so the JSON can't end the script.
    // per version when they differ: { 'lang=fr': [...] } (present/viewer.js reads the one shown)
    const notesByCombo = perCombo.map(c => c.notes);
    const sameNotes = notesByCombo.every(n => JSON.stringify(n) === JSON.stringify(notesByCombo[0]));
    const notesData = sameNotes ? notesByCombo[0] : Object.fromEntries(list.map((c, ci) => [comboKey(c), notesByCombo[ci]]));
    const notesJson = JSON.stringify(notesData).replace(/</g, '\\u003c');
    const wanted = startAt !== null ? Number(startAt) : pages.findIndex(page => page.source === (Number(startSlide) || 0));
    const start = Math.max(0, Math.min(pages.length - 1, wanted));

    return `<!DOCTYPE html><html lang="${escapeHtml(menu.lang || 'en')}" data-equations="${p.equations === 'text' ? 'text' : 'center'}"><head><meta charset="UTF-8"><title>${escapeHtml(p.projectName || 'Presentation')}</title>
        <style>${katexCss}</style>
        <style>${textStyles}</style>
        <style>${fontCss}</style>${versionsCss}
        <style>
            body { background: #000000; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; font-family: sans-serif; overflow: hidden; cursor: default; }
            .slide-wrapper { width: 100vw; height: 100vh; display: flex; justify-content: center; align-items: center; position: relative; }
            .slide { display: none; transform-origin: center center; }
            .slide.active { display: block; }
            [data-step], [data-until] { transition: opacity 0.25s ease; }
            .step-hidden { opacity: 0; visibility: hidden; }
            .gl-off { display: none !important; } /* hidden by its condition (visible:"=…") */
            [data-gl-link] { cursor: pointer; }
            .gl-colorkey .gl-key.off { opacity: 0.35; text-decoration: line-through; } /* a colour key's legend: a key turned off */
            .gl-colorkey .gl-key.off .gl-key-swatch { filter: grayscale(1); }
            .gluon-blank { position: fixed; inset: 0; z-index: 2000; pointer-events: none; opacity: 0; transition: opacity 0.2s; }
            .gluon-blank.black { background: #000000; opacity: 1; }
            .gluon-blank.white { background: #ffffff; opacity: 1; }
            .gluon-counter { position: fixed; right: 24px; bottom: 20px; z-index: 2001; padding: 6px 12px; border-radius: 6px; background: rgba(15, 23, 42, 0.85); color: #e2e8f0; font: 14px system-ui, sans-serif; opacity: 0; transition: opacity 0.3s; pointer-events: none; }
            .gluon-counter.visible { opacity: 1; }
            .nav-hint { position: fixed; bottom: 20px; color: #94a3b8; font-size: 14px; pointer-events: none; z-index: 1000; transition: opacity 0.6s; }
            .nav-hint.hidden { opacity: 0; }
            .print-pages { display: none; }
            .gl-site-home { position: fixed; top: 12px; left: 12px; z-index: 1500; padding: 6px 12px; border-radius: 6px; background: rgba(15, 23, 42, 0.75); color: #f8fafc; font: 14px system-ui, sans-serif; text-decoration: none; opacity: 0.35; transition: opacity 0.2s; }
            .gl-site-home:hover, .gl-site-home:focus-visible { opacity: 1; }

            /* Presenter view (present/viewer.js) */
            body.gluon-presenter { display: block; background: #0b1120; color: #e2e8f0; font-family: system-ui, sans-serif; }
            body.gluon-presenter .slide-wrapper, body.gluon-presenter .nav-hint { display: none; }
            .gp { position: fixed; inset: 0; display: grid; grid-template-columns: 3fr 2fr; grid-template-rows: auto 1fr 1fr; gap: 12px; padding: 12px; box-sizing: border-box; }
            .gp-bar { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; font-size: 15px; }
            .gp-timer { font: 600 30px/1 ui-monospace, monospace; color: #f8fafc; min-width: 110px; }
            .gp-timer.paused { color: #f59e0b; }
            .gp-clock { color: #94a3b8; font-size: 18px; margin-left: 8px; }
            .gp-pos { color: #cbd5e1; margin-left: 16px; }
            .gp-spacer { flex: 1; }
            .gp-audience { color: #f59e0b; }
            .gp button { background: #1e293b; color: #e2e8f0; border: 1px solid #334155; border-radius: 6px; padding: 6px 12px; font: inherit; cursor: pointer; }
            .gp button:hover { background: #334155; }
            .gp button.on { background: #f8fafc; color: #0f172a; }
            .gp-current { grid-row: 2 / 4; }
            .gp section { display: flex; flex-direction: column; min-height: 0; min-width: 0; }
            .gp-label { display: flex; align-items: center; gap: 6px; color: #94a3b8; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
            .gp-label button { padding: 1px 7px; font-size: 12px; text-transform: none; }
            .gp-stage { position: relative; flex: 1; min-height: 0; overflow: hidden; }
            .gp-current .gp-stage { cursor: pointer; }
            .gp-current .gp-stage.blanked::after { content: 'Audience sees a blank screen'; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.6); color: #f8fafc; font-size: 18px; }
            .gp-copy { position: absolute !important; display: block !important; transform-origin: top left; box-shadow: 0 8px 24px rgba(0,0,0,0.5) !important; }
            .gp-end { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #64748b; border: 1px dashed #334155; border-radius: 6px; }
            .gp-notes-text { flex: 1; overflow: auto; white-space: pre-wrap; line-height: 1.45; background: #111827; border: 1px solid #1f2937; border-radius: 6px; padding: 12px 14px; color: #f1f5f9; }
            .gp-notes-text.empty { color: #64748b; font-style: italic; }

            @page { size: ${p.slideWidth}px ${p.slideHeight}px; margin: 0; }
            @media print {
                body { height: auto; display: block; background: #ffffff; }
                /* Printing (vector PDF): one page per build step, made by the viewer. */
                .slide-wrapper { width: auto; height: auto; display: block; position: static; }
                body:has(> .print-pages) .slide-wrapper { display: none !important; }
                .print-pages { display: block !important; }
                .slide { display: block !important; position: relative !important; left: 0 !important; top: 0 !important; margin: 0 !important; transform: none !important; box-shadow: none !important; border-radius: 0 !important; page-break-after: always; break-after: page; }
                .slide:last-child { page-break-after: auto; break-after: auto; }
                .step-hidden { opacity: 1 !important; visibility: visible !important; }
                .nav-hint, .gluon-blank, .gluon-counter, .gp, .gl-site-home { display: none !important; }
            }
        </style></head><body><div class="slide-wrapper">${slidesMarkup}</div>${site && site.home && site.place !== 'none' && mode !== 'presenter' ? `<a class="gl-site-home" href="${escapeHtml(site.home.href)}" title="Back to the site">⌂ ${escapeHtml(site.title)}</a>` : ''}${menu.markup}${menu.script}
        <div class="nav-hint">→ / Space: next · ←: back · S: presenter view · B: black screen · F: full screen · number + Enter: go to slide${langKey}</div>
        <script type="application/json" id="gluon-notes">${notesJson}<\/script>
        <script>window.GLUON_START = { slide: ${start}, step: ${Math.max(1, Number(startStep) || 1)} };${mode === 'presenter' ? " window.GLUON_MODE = 'presenter';" : ''}<\/script>
        <script>${viewerJs.replace(/<\/script/gi, '<\\/script')}<\/script>${linksScript()}${liveJs}</body></html>`;
}

registerDocExport('slides', {
    html: deckHtml,
    deck: true, // a one-file export shows it full screen, ← Back when reached by a link
});
