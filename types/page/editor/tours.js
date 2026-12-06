// ============================================================
// types/page/editor/tours.js — "Show me how" tours about a page
// (ui/tours.js: the contract): its editor's `tours` part
// (editor/docEditor.js), offered first in a file of this type.
// ============================================================

export const tours = [
    {
        id: 'page', title: 'A page: moving around, phone width, Preview', keywords: ['page', 'scroll', 'minimap', 'outline', 'phone', 'mobile', 'preview', 'responsive'],
        steps: () => [
            { target: '.page-minimap', title: 'The minimap', text: 'The whole page small, with a frame on the part you see: click or drag on it to go anywhere. Under it, the outline lists the headings.' },
            { target: '[data-action="preview"]', title: '▶ Preview', text: 'The page as exported, without writing anything, at full, tablet or phone width: on a phone, objects side by side go one under the other.' },
        ],
    },
];
