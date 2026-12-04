// ============================================================
// core/renderContext.js — The app's render context (the contract is in
// core/draw.js): what elements' drawing gets from the open project,
// from the app's own modules. One per context: 'canvas' and 'thumb'
// show the variables as inputs set them now, 'export' where they start.
// ============================================================

import { ElementRegistry } from './registry.js';
import { resolveColor } from './colors.js';
import { fontStack } from './fonts.js';
import { allVariables, startingVariables, inputStart, choiceOptions, colorKeyEntries } from './variables.js';
import { dataTable } from './plotData.js';
import { hasAutoBibliography, bibliographyPages, bibliographyPageContent } from './bibPages.js';
import { renderMarkdownAndKatex, renderMarkdownAndKatexToString, projectImage, buildStaticElement, exportElementMarkup } from './render.js';
import { resolveInstance, withinMacro } from './macros.js';

const contexts = new Map();

function make(mode) {
    return Object.freeze({
        mode,
        vars: mode === 'export' ? startingVariables : allVariables,
        startVars: startingVariables,
        inputStart,
        choiceOptions,
        colorKeyEntries,
        color: resolveColor,
        font: fontStack,
        markdown: (node, text) => renderMarkdownAndKatex(node, text),
        markdownHtml: (text) => renderMarkdownAndKatexToString({ content: text }),
        pagedText(el) {
            if (!hasAutoBibliography(el)) return { content: el.content, more: 0 };
            const pages = bibliographyPages({ ...el });
            return { content: bibliographyPageContent({ ...el }, 0), more: Math.max(0, pages.length - 1) };
        },
        image: (path) => projectImage(path),
        data: (path) => dataTable(path),
        element: (child, className = 'group-child') => buildStaticElement(child, className),
        elementHtml: (child) => exportElementMarkup(child),
        instance: (el) => resolveInstance(el),
        insideMacro: (ref, fn) => withinMacro(ref, fn),
    });
}

/** The render context for 'canvas', 'thumb' or 'export'. */
export function renderContext(mode = 'canvas') {
    if (!contexts.has(mode)) contexts.set(mode, make(mode));
    return contexts.get(mode);
}

ElementRegistry.setRenderContext(renderContext);
