// ============================================================
// types/slides/editor/slideList.js — The slides in the editor's sidebar:
// thumbnails (with their master), sections (folded or not), dragging to
// reorder; choosing, adding, deleting, renaming slides and moving
// between them. A part of the slides type's editor (index.js).
// ============================================================

import { contextForSlide, withSlideContext } from '../../../core/fields.js';
import { masterFor } from '../../../core/masters.js';
import { buildStaticElement, escapeHtml } from '../../../core/render.js';
import { allocateSlideId, state } from '../../../core/state.js';
import { flashSaveIndicator, markDirty } from '../../../editor-core/saving.js';
import { getSelectedElementIndices, getSelectedSlideIndices, isEditingMaster, session, setEditingGroup, setSelectedElementIndices, setSelectedSlideIndices } from '../../../editor-core/session.js';
import { renderEditor } from '../../../editor/editor.js';
import { layoutForNewSlide } from './layouts.js';
import { slideTitle, setSlideTitle, slideSkipped, sectionTitle, nameTranslated } from '../../../core/versionTexts.js';
const SLIDE_DRAG_THRESHOLD_PX = 5;

// ---------- Thumbnails ----------

function buildThumbElement(el) {
    return buildStaticElement(el, 'thumb-element');
}

/** What a slide's thumbnail draws: its master's elements, then its own. */
function thumbElementsOf(slide) {
    const master = masterFor(slide);
    return [...(master ? master.elements : []), ...(slide ? slide.elements : [])];
}

export function updateThumbnailLive() {
    if (isEditingMaster()) return; // the slides' thumbnails update when leaving the master
    const activeContainer = document.querySelectorAll('.thumb-container')[session.currentSlideIndex];
    if (!activeContainer) return;
    const scaler = activeContainer.querySelector('.thumb-canvas-scaler');
    if (!scaler) return;

    scaler.innerHTML = '';
    const slide = state.slides[session.currentSlideIndex];
    withSlideContext(contextForSlide(session.currentSlideIndex), () => {
        thumbElementsOf(slide).forEach(el => scaler.appendChild(buildThumbElement(el)));
    });
}

export function updateSlideTitleInput() {
    const input = document.getElementById('slide-title-input');
    if (!input) return;
    const slide = state.slides[session.currentSlideIndex];
    const desired = slide ? (slideTitle(slide) || '') : ''; // in the version shown (core/versionTexts.js)
    if (document.activeElement !== input && input.value !== desired) {
        input.value = desired;
    }
}

function updateThumbLabels() {
    document.querySelectorAll('.thumb-container').forEach((container, idx) => {
        const slide = state.slides[idx];
        const labelRow = container.querySelector('.thumb-label-row');
        if (slide && labelRow) {
            labelRow.innerHTML = labelHtml(slide, idx);
        }
    });
}

/** A thumbnail's label: its name in the version shown (marked when not translated yet), its number. */
function labelHtml(slide, idx) {
    const missing = !nameTranslated(slide);
    return `<span${missing ? ' class="version-untranslated-name" title="No name in the language shown yet"' : ''}>${escapeHtml(slideTitle(slide))}</span><span>${idx + 1}</span>`;
}

export function renameCurrentSlide(value) {
    const slide = state.slides[session.currentSlideIndex];
    if (!slide) return;
    setSlideTitle(slide, value); // the version shown's (core/versionTexts.js)
    markDirty();
    updateThumbLabels();
}


/** Each thumbnail's content scaled to the thumbnail's width (any slide size). */
export function fitThumbnails() {
    const thumb = document.querySelector('#slides-thumb-list .slide-thumb');
    if (!thumb || !thumb.clientWidth) return;
    document.getElementById('slides-thumb-list').style.setProperty('--thumb-scale', String(thumb.clientWidth / state.slideWidth));
}


// ---------- Thumbnails, Slide selection & Drag reorder ----------

export function updateSlideThumbSelectionUI() {
    const selectedSet = new Set(getSelectedSlideIndices());
    document.querySelectorAll('.thumb-container').forEach((container, idx) => {
        container.classList.toggle('active', idx === session.currentSlideIndex);
        container.classList.toggle('selected', selectedSet.has(idx));
    });
}

function reorderSlides(movingIndices, targetIndex, placeAfter) {
    const movingSet = new Set(movingIndices);
    const movingSlides = movingIndices.map(idx => state.slides[idx]).filter(Boolean);
    if (movingSlides.length === 0) return false;

    const remainingSlides = [];
    const remainingOrigIndices = [];
    state.slides.forEach((s, idx) => {
        if (!movingSet.has(idx)) {
            remainingSlides.push(s);
            remainingOrigIndices.push(idx);
        }
    });

    let insertPos = remainingSlides.length;
    if (targetIndex >= 0 && targetIndex < state.slides.length) {
        if (movingSet.has(targetIndex)) {
            let found = -1;
            if (placeAfter) {
                for (let i = targetIndex + 1; i < state.slides.length; i++) {
                    if (!movingSet.has(i)) {
                        found = remainingOrigIndices.indexOf(i);
                        break;
                    }
                }
                insertPos = found !== -1 ? found : remainingSlides.length;
            } else {
                for (let i = targetIndex - 1; i >= 0; i--) {
                    if (!movingSet.has(i)) {
                        found = remainingOrigIndices.indexOf(i) + 1;
                        break;
                    }
                }
                insertPos = found !== -1 ? found : 0;
            }
        } else {
            const remIdx = remainingOrigIndices.indexOf(targetIndex);
            insertPos = placeAfter ? remIdx + 1 : remIdx;
        }
    }

    const nextSlides = [
        ...remainingSlides.slice(0, insertPos),
        ...movingSlides,
        ...remainingSlides.slice(insertPos),
    ];

    const unchanged = nextSlides.length === state.slides.length
        && nextSlides.every((s, idx) => s === state.slides[idx]);
    if (unchanged) return false;

    const activeSlideObj = state.slides[session.currentSlideIndex];
    state.slides = nextSlides;

    const newSelectedIndices = movingSlides.map(s => state.slides.indexOf(s)).filter(i => i !== -1);
    const newActiveIdx = activeSlideObj ? state.slides.indexOf(activeSlideObj) : 0;
    session.currentSlideIndex = newActiveIdx !== -1 ? newActiveIdx : (newSelectedIndices[0] ?? 0);
    setSelectedSlideIndices(newSelectedIndices);
    setSelectedElementIndices([], null);

    markDirty();
    renderEditor();
    flashSaveIndicator(movingSlides.length > 1 ? `${movingSlides.length} slides reordered ✓` : 'Slide reordered ✓');
    return true;
}

function attachSlideDragReorder(container, idx, thumbList) {
    container.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const multiToggle = e.ctrlKey || e.metaKey;
        const startX = e.clientX;
        const startY = e.clientY;
        let isDragging = false;
        let dropTargetIdx = null;
        let dropAfter = false;

        const containers = () => [...thumbList.querySelectorAll('.thumb-container')];

        const clearIndicators = () => {
            containers().forEach(c => {
                c.classList.remove('dragging', 'drop-before', 'drop-after');
            });
        };

        const computeDropTarget = (clientY) => {
            const list = containers();
            for (let i = 0; i < list.length; i++) {
                const rect = list[i].getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                if (clientY < midY) {
                    return { targetIdx: i, after: false };
                }
            }
            return { targetIdx: list.length - 1, after: true };
        };

        const onMouseMove = (moveEvent) => {
            const dist = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
            if (!isDragging && dist >= SLIDE_DRAG_THRESHOLD_PX) {
                isDragging = true;

                let currentSel = getSelectedSlideIndices();
                if (multiToggle && !currentSel.includes(idx)) {
                    session.currentSlideIndex = idx;
                    setSelectedSlideIndices([idx]);
                    setSelectedElementIndices([], null);
                    updateSlideThumbSelectionUI();
                }

                const activeSel = new Set(getSelectedSlideIndices());
                containers().forEach((c, cIdx) => {
                    if (activeSel.has(cIdx)) c.classList.add('dragging');
                });
            }

            if (!isDragging) return;

            const info = computeDropTarget(moveEvent.clientY);
            dropTargetIdx = info.targetIdx;
            dropAfter = info.after;

            containers().forEach((c, cIdx) => {
                c.classList.remove('drop-before', 'drop-after');
                if (cIdx === dropTargetIdx) {
                    c.classList.add(dropAfter ? 'drop-after' : 'drop-before');
                }
            });
        };

        const onMouseUp = (upEvent) => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);

            const wasDragging = isDragging;
            const finalTarget = dropTargetIdx;
            const finalAfter = dropAfter;
            clearIndicators();

            if (wasDragging) {
                const suppressClick = (clickEvt) => {
                    clickEvt.stopPropagation();
                    clickEvt.preventDefault();
                };
                container.addEventListener('click', suppressClick, { capture: true, once: true });
                setTimeout(() => container.removeEventListener('click', suppressClick, { capture: true }), 0);

                if (finalTarget !== null) {
                    const movingIndices = getSelectedSlideIndices();
                    reorderSlides(movingIndices, finalTarget, finalAfter);
                }
                return;
            }

            if (multiToggle) {
                toggleSlideSelection(idx);
            } else if (upEvent.button === 0) {
                selectSlide(idx);
            }
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
    });
}


// ---------- Sections in the sidebar ----------

const collapsedSections = new Set(); // UI only, not saved

function sectionHeader(name, firstIndex) {
    const header = document.createElement('div');
    header.className = `thumb-section${collapsedSections.has(name) ? ' collapsed' : ''}`;
    header.dataset.section = name;
    let count = 0;
    for (let i = firstIndex; i < state.slides.length && state.slides[i].section === name; i++) count++;
    header.innerHTML = `<span class="thumb-section-caret">▾</span><span class="thumb-section-name">${escapeHtml(sectionTitle(firstIndex) || name)}</span><span class="thumb-section-count">${count}</span>`;
    header.title = 'Click to fold or unfold this section';
    header.addEventListener('click', () => {
        if (collapsedSections.has(name)) collapsedSections.delete(name);
        else collapsedSections.add(name);
        renderEditor();
    });
    return header;
}

/** Section headers changed (typing a section name): redraw the sidebar soon. */
let sectionRedrawTimer = null;
export function renderThumbnailSectionHeaders() {
    clearTimeout(sectionRedrawTimer);
    sectionRedrawTimer = setTimeout(() => {
        const input = document.getElementById('slide-section');
        const hadFocus = document.activeElement === input;
        const caret = hadFocus ? input.selectionStart : null;
        renderEditor();
        const again = document.getElementById('slide-section');
        if (hadFocus && again) {
            again.focus();
            again.setSelectionRange(caret, caret);
        }
    }, 400);
}

// ---------- Slide operations ----------

/** A new slide after slide `after` (default: the last), in its section, with its layout; selected. */
export function addSlide(after = state.slides.length - 1) {
    const usedTitles = new Set(state.slides.map(s => s.title));
    let n = after + 2;
    while (usedTitles.has(`Slide ${n}`)) n++;
    const prev = state.slides[after];
    // the slide it follows: its section, its master, its layout (after a title slide: title and content)
    const layout = layoutForNewSlide(prev);
    const slide = { id: allocateSlideId(), title: `Slide ${n}`, elements: [], ...(prev && prev.section ? { section: prev.section } : {}), ...(prev && prev.master ? { master: prev.master } : {}), ...(layout ? { layout } : {}) };
    const newIdx = Math.max(0, Math.min(state.slides.length, after + 1));
    state.slides.splice(newIdx, 0, slide);
    session.currentSlideIndex = newIdx;
    setSelectedSlideIndices([newIdx]);
    setSelectedElementIndices([], null);
    markDirty();
    renderEditor();
}


export function selectSlide(index) {
    if (index < 0 || index >= state.slides.length) return;
    if (index !== session.currentSlideIndex) session.previewStep = null; // each slide starts with all its steps
    setEditingGroup(null);
    session.editingMasterIndex = null;
    session.currentSlideIndex = index;
    setSelectedSlideIndices([index]);
    setSelectedElementIndices([], null);
    renderEditor();
}

export function navigateSlideByArrow(delta) {
    if (!Array.isArray(state.slides) || state.slides.length === 0) return false;
    const nextIdx = Math.max(0, Math.min(state.slides.length - 1, session.currentSlideIndex + delta));
    if (nextIdx === session.currentSlideIndex) return true;
    selectSlide(nextIdx);
    return true;
}

export function toggleSlideSelection(index) {
    if (index < 0 || index >= state.slides.length) return;
    let current = getSelectedSlideIndices();
    if (current.includes(index)) {
        if (current.length > 1) {
            current = current.filter(i => i !== index);
            setSelectedSlideIndices(current);
            if (session.currentSlideIndex === index) {
                session.currentSlideIndex = current[0];
            }
        }
    } else {
        setSelectedSlideIndices([...current, index]);
        session.currentSlideIndex = index;
    }
    setSelectedElementIndices([], null);
    renderEditor();
}

export function extendSlideSelectionByArrow(delta) {
    if (!Array.isArray(state.slides) || state.slides.length === 0) return false;
    const currentIdx = Math.max(0, Math.min(session.currentSlideIndex, state.slides.length - 1));
    const nextIdx = Math.max(0, Math.min(state.slides.length - 1, currentIdx + delta));

    const existing = getSelectedSlideIndices();
    const merged = [...new Set([...existing, currentIdx, nextIdx])].sort((a, b) => a - b);

    session.currentSlideIndex = nextIdx;
    setSelectedSlideIndices(merged);
    setSelectedElementIndices([], null);
    renderEditor();
    return true;
}

export function deleteSelectedSlides(showFlash = true) {
    if (getSelectedElementIndices().length > 0) return false;

    const toDelete = getSelectedSlideIndices();
    if (toDelete.length === 0 || state.slides.length === 0) return false;

    const removeSet = new Set(toDelete);
    const remaining = state.slides.filter((_, idx) => !removeSet.has(idx));

    if (remaining.length === 0) {
        state.slides = [{ id: allocateSlideId(), title: 'Slide 1', elements: [] }];
        session.currentSlideIndex = 0;
        setSelectedSlideIndices([0]);
    } else {
        state.slides = remaining;
        const firstDeleted = Math.min(...toDelete);
        session.currentSlideIndex = Math.max(0, Math.min(firstDeleted, state.slides.length - 1));
        setSelectedSlideIndices([session.currentSlideIndex]);
    }

    setSelectedElementIndices([], null);
    markDirty();
    renderEditor();
    if (showFlash) {
        flashSaveIndicator(toDelete.length > 1 ? `${toDelete.length} slides deleted ✓` : 'Slide deleted ✓');
    }
    return true;
}


/** The sidebar (editor/docEditor.js renderSidebar): the slides' thumbnails, their sections, "Add slide". */
export function renderSidebar(thumbList) {
    updateSlideTitleInput();

    const selectedSlideSet = new Set(getSelectedSlideIndices());

    state.slides.forEach((slide, idx) => {
        const section = slide.section || '';
        if (section && section !== (idx > 0 ? (state.slides[idx - 1].section || '') : '')) {
            thumbList.appendChild(sectionHeader(section, idx));
        }
        const container = document.createElement('div');
        container.className = `thumb-container ${idx === session.currentSlideIndex ? 'active' : ''} ${selectedSlideSet.has(idx) ? 'selected' : ''}`;
        container.dataset.slideId = String(slide.id);
        if (section && collapsedSections.has(section)) container.classList.add('in-collapsed-section');
        attachSlideDragReorder(container, idx, thumbList);

        const labelRow = document.createElement('div');
        labelRow.className = 'thumb-label-row';
        labelRow.innerHTML = labelHtml(slide, idx);
        // skipped in the version shown (hidden:yes): greyed
        if (slideSkipped(slide)) { container.classList.add('version-skipped'); container.title = 'Not in the version shown (hidden:yes)'; }

        const thumb = document.createElement('div');
        thumb.className = 'slide-thumb';

        const scaler = document.createElement('div');
        scaler.className = 'thumb-canvas-scaler';

        // Fields (\slidenumber ...) show this slide's values.
        withSlideContext(contextForSlide(idx), () => thumbElementsOf(slide).forEach(el => {
            scaler.appendChild(buildThumbElement(el));
        }));

        thumb.appendChild(scaler);
        container.appendChild(labelRow);
        container.appendChild(thumb);
        thumbList.appendChild(container);
    });

    const addThumb = document.createElement('div');
    addThumb.className = 'slide-thumb-add';
    addThumb.onclick = () => addSlide();
    addThumb.innerHTML = `
        <span style="font-size: 16px; font-weight: bold;">+</span>
        <span>Add Slide</span>`;
    thumbList.appendChild(addThumb);
    fitThumbnails();
}
