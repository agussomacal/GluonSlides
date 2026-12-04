// ============================================================
// types/slides/editor/index.js — The slides type's editor parts, given
// to the editor (editor/docEditor.js: the contract). The editor works on
// the page being edited; what makes it a slide editor is here: the slide
// list (slideList.js), masters (masters.js), the slide's panel
// (slidePanel.js) and builds (steps.js).
// ============================================================

import { registerDocEditor } from '../../../editor/docEditor.js';
import {
    renderSidebar, updateThumbnailLive, fitThumbnails, selectSlide, navigateSlideByArrow,
    extendSlideSelectionByArrow, deleteSelectedSlides, updateSlideThumbSelectionUI, addSlide,
} from './slideList.js';
import { decorateCanvas, guideExtras, panelBanner, leaveMaster } from './masters.js';
import { panelPage } from './slidePanel.js';
import { decorateElement, stepSection, updateStepPreview } from './steps.js';
import { copyPages, pastePages } from './pages.js';
import { onSlideLayoutPanel } from './layouts.js';
import { session, setEditingGroup } from '../../../editor-core/session.js';
import { state } from '../../../core/state.js';

// While a master is edited: no moving between slides, selecting, deleting or pasting slides (Esc leaves the master).
const notOnMaster = (fn) => (...args) => (session.editingMasterIndex !== null ? false : fn(...args));

registerDocEditor('slides', {
    renderSidebar(list) {
        const heading = document.querySelector('.sidebar-header h3');
        if (heading) heading.textContent = 'Slide Name';
        const input = document.getElementById('slide-title-input');
        if (input) input.placeholder = 'Slide Title';
        renderSidebar(list);
    },
    refreshCurrentPage: updateThumbnailLive,
    selectionChanged: updateSlideThumbSelectionUI,
    fitSidebar: fitThumbnails,
    decorateCanvas,
    guideExtras,
    decorateElement,
    beforeCanvas: updateStepPreview,
    panelBanner,
    panelPage,
    panelElement: stepSection,
    escape: leaveMaster,
    goToPage: selectSlide,
    addPage: addSlide,
    stepPage: notOnMaster(navigateSlideByArrow),
    extendPageSelection: notOnMaster(extendSlideSelectionByArrow),
    deletePages: notOnMaster(deleteSelectedSlides),
    panelEvent: (e) => onSlideLayoutPanel(e),
    copyPages,
    pastePages,
    // where search and "go to" look: the slides, then the masters (editor/navigate.js)
    places: () => [
        { pages: state.slides || [], open: (i) => { leaveMaster(); if (session.currentSlideIndex !== i) selectSlide(i); } },
        { pages: state.masters || [], open: (i) => { setEditingGroup(null); session.editingMasterIndex = i; } },
    ],
});
