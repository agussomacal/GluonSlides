// ============================================================
// types/slides/editor/steps.js — Builds in the editor: an object's
// "Appears at step" / "Disappears after step" fields, its step label on
// the canvas, and the toolbar's step preview (session.previewStep: the
// slide as it looks at one step). Steps themselves: core/steps.js.
// ============================================================

import { elementStep, elementUntil, slideStepCount, visibleAtStep } from '../../../core/steps.js';
import { currentSlide, session, setSelectedElementIndices } from '../../../editor-core/session.js';
import { renderEditor } from '../../../editor/editor.js';
/** Builds: the click at which the element appears while presenting. */
export function stepSection(el) {
    return `
        <div class="prop-group">
            <label title="While presenting, the element appears after this many clicks on its slide (1 = shown from the start)">Appears at step</label>
            <input type="number" class="prop-control" min="1" step="1" value="${Number(el.step) > 1 ? Math.round(el.step) : 1}" data-prop="step">
        </div>
        <div class="prop-group">
            <label title="The last step it is shown at; after it the element disappears (empty: it stays to the end of the slide)">Disappears after step</label>
            <input type="number" class="prop-control" min="${elementStep(el)}" step="1" value="${elementUntil(el) ?? ''}" placeholder="never" data-prop="until">
        </div>`;
}


// ---------- Step preview (toolbar): the slide as it looks at one step ----------

/** The toolbar's Steps selector: All, or one step of the current slide. */
export function updateStepPreview() {
    const select = document.getElementById('step-preview');
    if (!select) return;
    const slide = session.editingMasterIndex === null ? currentSlide() : null;
    const n = slide ? slideStepCount(slide) : 1;
    if (session.previewStep && session.previewStep > n) session.previewStep = null;
    select.hidden = n <= 1;
    const wanted = ['all', ...Array.from({ length: n }, (_, i) => String(i + 1))];
    if ([...select.options].map(o => o.value).join() !== wanted.join()) {
        select.innerHTML = wanted.map(v => `<option value="${v}">${v === 'all' ? 'Steps: all' : `Step ${v} of ${n}`}</option>`).join('');
    }
    select.value = session.previewStep ? String(session.previewStep) : 'all';
    select.classList.toggle('active', Boolean(session.previewStep));
}

document.getElementById('step-preview')?.addEventListener('change', (e) => {
    session.previewStep = e.target.value === 'all' ? null : Number(e.target.value);
    setSelectedElementIndices([], null); // what is selected may be hidden now
    renderEditor();
});



/** On the canvas: its step label, and hidden when the step preview doesn't show it. */
export function decorateElement(el, domEl) {
    const from = elementStep(el), until = elementUntil(el);
    if (from > 1 || until !== null) domEl.dataset.stepLabel = until !== null ? (until > from ? `${from}–${until}` : `${from} only`) : String(from);
    if (session.previewStep && !visibleAtStep(el, session.previewStep)) domEl.classList.add('step-preview-hidden');
}
