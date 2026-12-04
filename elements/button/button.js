// ============================================================
// elements/button/button.js — The button element: its three parts put
// together and registered.
//   button.lang.js    what it is in a .gl file, defaults
//   button.render.js  drawing it (editor, presenting, exported HTML)
//   button.editor.js  the toolbar entry and the property panel
// ============================================================

import { ElementRegistry } from '../../core/registry.js';
import { ButtonLang } from './button.lang.js';
import { ButtonRender } from './button.render.js';
import { ButtonEditor } from './button.editor.js';

ElementRegistry.register({ lang: ButtonLang, ...ButtonRender, ...ButtonEditor });
