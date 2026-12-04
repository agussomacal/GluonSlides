// ============================================================
// elements/shape/shape.js — The shape element: its three parts put
// together and registered.
//   shape.lang.js    what it is in a .gl file, defaults, model rules
//   shape.render.js  drawing it (editor, presenting, exported HTML)
//   shape.editor.js  the toolbar presets and the property panel
// ============================================================

import { ElementRegistry } from '../../core/registry.js';
import { ShapeLang } from './shape.lang.js';
import { ShapeRender } from './shape.render.js';
import { ShapeEditor } from './shape.editor.js';

ElementRegistry.register({ lang: ShapeLang, ...ShapeRender, ...ShapeEditor });
