// ============================================================
// export/page.js — A page document (types/page/) as one HTML file: the
// page as wide as the reader's window (scaled down when narrower than
// it, never up), its objects as in the editor. Those with a step
// (step:2) appear when they are scrolled into view (and their
// animations start then). Called by export/html.js getExportHtmlString.
// ============================================================

import { escapeHtml, exportElementMarkup } from '../core/render.js';
import { elementStep } from '../core/steps.js';
import { withSlideContext, invalidateNumbering } from '../core/fields.js';
import { applyFormulas, syncThemeColors } from '../core/bindings.js';
import { startingVariables } from '../core/variables.js';
import { state, applyDocumentSize } from '../core/state.js';
import { linksScript } from './links.js';

/** The page's markup: its objects, those that appear on scrolling marked data-step. */
export function pageMarkup(p) {
    const page = (p.slides || [])[0] || { elements: [] };
    const bg = p.isDarkMode ? '#1e293b' : '#ffffff';
    let markup = `<div class="slide gl-page" id="slide-0" data-source="0" style="width: ${p.slideWidth}px; height: ${p.slideHeight}px; background: ${bg};">`;
    (page.elements || []).forEach(el => {
        const html = exportElementMarkup(el, p);
        markup += elementStep(el) > 1 ? html.replace(/^<div /, '<div data-step="2" ') : html;
    });
    return markup + '</div>';
}

/** The script that fits the page to the window and reveals what is scrolled into view. */
function pageScript(p) {
    return `<script>(function () {
// the animations (export/html.js liveScript) play on "slide 0, every step": those of an object not yet revealed wait
window.GluonViewer = { position: function () { return { slide: 0, step: Infinity }; } };
var W = ${Number(p.slideWidth) || 1200}, H = ${Number(p.slideHeight) || 600};
var frame = document.getElementById('gl-page-frame'), page = document.getElementById('slide-0');
function fit() {
    var s = Math.min(1, document.documentElement.clientWidth / W);
    page.style.transform = 'scale(' + s + ')';
    frame.style.width = (W * s) + 'px';
    frame.style.height = (H * s) + 'px';
}
window.addEventListener('resize', fit);
fit();
var later = page.querySelectorAll('[data-step]');
function reveal(node) {
    node.classList.remove('gl-unrevealed');
    window.dispatchEvent(new CustomEvent('gluon-rendered'));
}
if (!('IntersectionObserver' in window)) return;
var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { seen.unobserve(e.target); reveal(e.target); } });
}, { threshold: 0.15 });
later.forEach(function (node) { node.classList.add('gl-unrevealed'); seen.observe(node); });
})();<\/script>`;
}

/**
 * The page as one HTML file. `styles`: the stylesheets (KaTeX, text
 * styles, fonts) as <style> elements; `liveScript(needed, needsMatplotlib)`:
 * the sliders' and animations' engine (export/html.js).
 */
export async function pageHtml(p, { styles, liveScript }) {
    applyDocumentSize(p); // as tall as its content
    applyFormulas(startingVariables(p), p);
    invalidateNumbering(p);
    const markup = withSlideContext({ source: 0, number: 1, total: 1 }, () => pageMarkup(p));
    if (p === state) applyFormulas(); else syncThemeColors();
    const liveJs = await liveScript(/data-glslider|data-glinput|data-gl-plot|data-glbind|data-glanim/.test(markup), /&quot;lang&quot;:&quot;matplotlib&quot;/.test(markup));
    const bg = p.isDarkMode ? '#0f172a' : '#f1f5f9';
    return `<!DOCTYPE html><html lang="en" data-equations="${p.equations === 'text' ? 'text' : 'center'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(p.projectName || 'Page')}</title>
        ${styles}
        <style>
            html, body { margin: 0; padding: 0; }
            body { background: ${bg}; font-family: sans-serif; overflow-x: hidden; }
            .gl-page-frame { margin: 0 auto; position: relative; }
            .gl-page { position: absolute; left: 0; top: 0; transform-origin: top left; overflow: hidden; }
            .gl-page [data-step] { transition: opacity 0.6s ease, translate 0.6s ease; }
            .gl-page .gl-unrevealed { opacity: 0; translate: 0 32px; }
            [data-gl-link] { cursor: pointer; }
            .gl-off { display: none !important; } /* hidden by its condition (visible:"=…") */
            .gl-colorkey .gl-key.off { opacity: 0.35; text-decoration: line-through; }
            .gl-colorkey .gl-key.off .gl-key-swatch { filter: grayscale(1); }
            @page { size: ${p.slideWidth}px ${p.slideHeight}px; margin: 0; }
            @media print {
                body { background: #ffffff; }
                .gl-page-frame { width: auto !important; height: auto !important; }
                .gl-page { position: relative; transform: none !important; }
                .gl-page .gl-unrevealed { opacity: 1; translate: none; }
            }
        </style></head><body class="gluon-page"><div class="gl-page-frame" id="gl-page-frame">${markup}</div>
        ${pageScript(p)}${linksScript()}${liveJs}</body></html>`;
}
