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
    stepPage: navigateSlideByArrow,
    extendPageSelection: extendSlideSelectionByArrow,
    deletePages: deleteSelectedSlides,
});
