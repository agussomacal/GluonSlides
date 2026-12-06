// ============================================================
// elements/host.js — What an element's editing (<type>.js) asks of the
// editor it runs in: the colour field, redrawing the canvas, a busy
// overlay, going to a variable, a formula input. The editor provides
// them (provideElementHost, editor/editor.js), so elements import
// neither the editor nor the interface, and another editor on the same
// elements gives its own. Until provided: nothing drawn, nothing done.
// ============================================================

const host = {
    colorField: null,                            // (attrs, value, { allowNone }) -> HTML of a colour control
    redrawCanvas: () => {},                      // the slide drawn again
    busy: (label, promise) => promise,           // an overlay while promise runs; its result
    placeholder: (point, label, promise) => promise, // a box on the slide while promise runs; its result
    progressBar: () => {},                       // (container, { stage, done, total }) a progress bar drawn in container
    goToVariable: () => {},                      // (name) shows where a variable is defined
    attachFormulaInput: () => {},                // (field) a formula input gets suggestions
    askAndDownload: () => Promise.resolve(false), // (api, { name, title, message }) asks, downloads an optional component: true once there
};

/** The editor's services for elements (any subset of the members above). */
export function provideElementHost(services) {
    Object.assign(host, services);
}

export function colorField(...args) {
    if (!host.colorField) throw new Error('colorField: no editor provided one (provideElementHost)');
    return host.colorField(...args);
}
export const redrawCanvas = (...args) => host.redrawCanvas(...args);
export const busy = (...args) => host.busy(...args);
export const placeholder = (...args) => host.placeholder(...args);
export const progressBar = (...args) => host.progressBar(...args);
export const goToVariable = (...args) => host.goToVariable(...args);
export const attachFormulaInput = (...args) => host.attachFormulaInput(...args);
export const askAndDownload = (...args) => host.askAndDownload(...args);
