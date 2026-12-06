// ============================================================
// export/links.js — Following links in an exported file (a page or the
// slides): a click on an object with a link (data-gl-link, core/render.js)
// goes there; #name (on an object or in a text's link) goes to the object
// named so: scrolled to on a page, its slide shown in the slides. Opened
// with #name, the file starts there. In a frame with no address (the
// app's Present mode, a one-file export's page: export/bundle.js) the
// frame's parent is asked to follow it, told of Esc on a page (a deck's
// viewer tells it itself), and may send { type: 'gluon-go', name }.
// ============================================================

/** The script, as a <script> element. */
export function linksScript() {
    return `<script>(function () {
function named(name) {
    var all = document.querySelectorAll('[data-gl-name]');
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute('data-gl-name') === name) return all[i];
    return null;
}
function goToNamed(name) {
    var node = named(name);
    if (!node) return false;
    var slide = node.closest('.slide');
    if (window.GluonViewer && window.GluonViewer.go && slide && !slide.classList.contains('gl-page')) {
        window.GluonViewer.go(Number(slide.id.replace('slide-', '')), Infinity);
    } else {
        node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return true;
}
var framed = location.protocol === 'about:';
function follow(href, target) {
    if (/^gluon:/i.test(href)) { if (framed) window.parent.postMessage({ type: 'gluon-link', target: href }, '*'); return; } // the app's (a guided show): nothing outside it
    if (href.charAt(0) === '#') { goToNamed(decodeURIComponent(href.slice(1))); return; }
    if (framed) { window.parent.postMessage({ type: 'gluon-link', target: target || href }, '*'); return; }
    if (/^[a-z][\\w+.-]*:/i.test(href) && !/^file:/i.test(href)) window.open(href, '_blank', 'noopener');
    else location.href = href;
}
window.addEventListener('click', function (e) {
    if (e.button !== 0) return;
    var t = e.target;
    var a = t.closest && t.closest('a[href]');
    if (a) {
        var href = a.getAttribute('href');
        if (href.charAt(0) === '#' || framed || /^gluon:/i.test(href)) { e.preventDefault(); e.stopPropagation(); follow(href, a.getAttribute('data-gl-target')); }
        else e.stopPropagation(); // the browser follows it; not a click on the slide
        return;
    }
    if (t.closest && t.closest('input, select, textarea, button, label, [data-glslider]')) return;
    var host = t.closest && t.closest('[data-gl-link]');
    if (!host) return;
    e.preventDefault();
    e.stopPropagation();
    follow(host.getAttribute('data-gl-link'), host.getAttribute('data-gl-target'));
}, true);
// a button (elements/button/) reached with Tab: Enter or Space presses it (not the slide's next step)
window.addEventListener('keydown', function (e) {
    var t = e.target;
    if ((e.key !== 'Enter' && e.key !== ' ') || !t || !t.getAttribute || t.getAttribute('role') !== 'button' || !t.classList.contains('gl-button')) return;
    e.preventDefault();
    e.stopPropagation();
    t.click();
}, true);
window.addEventListener('message', function (e) {
    var m = e.data;
    if (m && m.type === 'gluon-go' && typeof m.name === 'string') setTimeout(function () { goToNamed(m.name); }, 60);
});
if (framed) window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.querySelector('.gl-page') && !(e.target && e.target.closest && e.target.closest('input, textarea, select'))) window.parent.postMessage({ type: 'gluon-exit' }, '*');
});
if (location.hash.length > 1 && !/^#(presenter-)?\\d/.test(location.hash)) {
    var start = decodeURIComponent(location.hash.slice(1));
    window.addEventListener('load', function () { setTimeout(function () { goToNamed(start); }, 60); });
}
})();<\/script>`;
}
