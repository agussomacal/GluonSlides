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
/** A site's menu (core/site.js siteNav) over the page, previous / next under it. */
function siteMarkup(nav) {
    if (!nav) return { top: '', bottom: '' };
    const a = (href, text, cls = '', current = false) => {
        const classes = [cls, current ? 'current' : ''].filter(Boolean).join(' ');
        return `<a${classes ? ` class="${classes}"` : ''} href="${escapeHtml(href)}"${current ? ' aria-current="page"' : ''}>${escapeHtml(text)}</a>`;
    };
    const sections = nav.sections.map(s => `<span class="gl-site-group">${s.name ? `<span class="gl-site-section">${escapeHtml(s.name)}</span>` : ''}${s.entries.map(e => a(e.href, e.title, '', e.current)).join('')}</span>`).join('');
    const title = nav.home ? a(nav.home.href, nav.title, 'gl-site-title', nav.home.current) : `<span class="gl-site-title">${escapeHtml(nav.title)}</span>`;
    const top = `<header class="gl-site-nav">${title}<nav>${sections}</nav></header>`;
    const bottom = nav.prev || nav.next
        ? `<footer class="gl-site-pager">${nav.prev ? a(nav.prev.href, `← ${nav.prev.title}`, 'prev') : '<span></span>'}${nav.next ? a(nav.next.href, `${nav.next.title} →`, 'next') : '<span></span>'}</footer>`
        : '';
    return { top, bottom };
}

export async function pageHtml(p, { styles, liveScript, site = null }) {
    applyDocumentSize(p); // as tall as its content
    applyFormulas(startingVariables(p), p);
    invalidateNumbering(p);
    const markup = withSlideContext({ source: 0, number: 1, total: 1 }, () => pageMarkup(p));
    if (p === state) applyFormulas(); else syncThemeColors();
    const liveJs = await liveScript(/data-glslider|data-glinput|data-gl-plot|data-glbind|data-glanim/.test(markup), /&quot;lang&quot;:&quot;matplotlib&quot;/.test(markup));
    const bg = p.isDarkMode ? '#0f172a' : '#f1f5f9';
    const menu = siteMarkup(site);
    const ink = p.isDarkMode ? '#e2e8f0' : '#0f172a', bar = p.isDarkMode ? '#1e293b' : '#ffffff', muted = p.isDarkMode ? '#94a3b8' : '#64748b';
    return `<!DOCTYPE html><html lang="en" data-equations="${p.equations === 'text' ? 'text' : 'center'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(p.projectName || 'Page')}</title>
        ${styles}
        <style>
            html, body { margin: 0; padding: 0; }
            body { background: ${bg}; font-family: sans-serif; overflow-x: hidden; }
            .gl-page-frame { margin: 0 auto; position: relative; }
            .gl-page { position: absolute; left: 0; top: 0; transform-origin: top left; overflow: hidden; }
            .gl-page [data-gl-name] { scroll-margin-top: 80px; } /* under a site's menu */
            .gl-page [data-step] { transition: opacity 0.6s ease, translate 0.6s ease; }
            .gl-page .gl-unrevealed { opacity: 0; translate: 0 32px; }
            [data-gl-link] { cursor: pointer; }
            .gl-off { display: none !important; } /* hidden by its condition (visible:"=…") */
            .gl-colorkey .gl-key.off { opacity: 0.35; text-decoration: line-through; }
            .gl-colorkey .gl-key.off .gl-key-swatch { filter: grayscale(1); }
            /* a site's menu (export/site.js) */
            .gl-site-nav { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 20px; padding: 10px 20px; background: ${bar}; color: ${ink}; font: 15px/1.4 system-ui, sans-serif; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12); }
            .gl-site-nav a { color: inherit; text-decoration: none; padding: 2px 6px; border-radius: 4px; }
            .gl-site-nav a:hover { background: rgba(127, 127, 127, 0.15); }
            .gl-site-nav a.current { font-weight: 600; box-shadow: inset 0 -2px 0 currentColor; border-radius: 0; }
            .gl-site-title { font-weight: 700; }
            .gl-site-nav nav { display: flex; flex-wrap: wrap; gap: 4px 18px; }
            .gl-site-group { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 2px 4px; }
            .gl-site-section { color: ${muted}; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; margin-right: 4px; }
            .gl-site-pager { display: flex; justify-content: space-between; gap: 20px; padding: 24px 20px 40px; font: 15px/1.4 system-ui, sans-serif; }
            .gl-site-pager a { color: ${ink}; text-decoration: none; padding: 10px 14px; border-radius: 8px; background: ${bar}; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12); }
            @page { size: ${p.slideWidth}px ${p.slideHeight}px; margin: 0; }
            @media print {
                body { background: #ffffff; }
                .gl-site-nav, .gl-site-pager { display: none; }
                .gl-page-frame { width: auto !important; height: auto !important; }
                .gl-page { position: relative; transform: none !important; }
                .gl-page .gl-unrevealed { opacity: 1; translate: none; }
            }
        </style></head><body class="gluon-page">${menu.top}<div class="gl-page-frame" id="gl-page-frame">${markup}</div>${menu.bottom}
        ${pageScript(p)}${linksScript()}${liveJs}</body></html>`;
}
