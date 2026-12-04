// ============================================================
// editor/inspector/providers/index.js — What the source view's code
// editor (code-editor/) knows of a project, registered in the order
// they are asked: a plot's body first, then body text (citations,
// variables, fields), directive names, then the lines of layouts, the
// slides type, the format and macros; a variable under a Ctrl+click last.
// ============================================================

import { registerProvider, directivesProvider } from '../../../code-editor/providers.js';
import { plotProvider } from './plot.js';
import { citationsProvider, variablesProvider, fieldsProvider, variableLinksProvider } from './text.js';
import { layoutsProvider } from './layouts.js';
import { slidesProvider } from './slides.js';
import { pageProvider } from './page.js';
import { siteProvider } from './site.js';
import { formatProvider } from './format.js';
import { macrosProvider } from './macros.js';

[
    plotProvider, citationsProvider, variablesProvider, fieldsProvider, directivesProvider,
    layoutsProvider, slidesProvider, pageProvider, siteProvider, formatProvider, macrosProvider, variableLinksProvider,
].forEach(registerProvider);
