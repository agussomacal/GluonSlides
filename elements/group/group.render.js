// ============================================================
// elements/group/group.render.js — Drawing a group: its children in
// their frameWidth x frameHeight space, scaled to the group's box (so
// resizing a group scales everything inside). Only the render context
// (core/draw.js).
// ============================================================

/** Horizontal / vertical scale from frame space to the group's box. */
export function groupScale(group) {
    return {
        sx: group.width / (group.frameWidth || group.width || 1),
        sy: group.height / (group.frameHeight || group.height || 1),
    };
}

/** The scaled inner frame div that holds the children. */
export function createGroupFrame(group) {
    const { sx, sy } = groupScale(group);
    const frame = document.createElement('div');
    frame.className = 'group-frame';
    frame.style.width = `${group.frameWidth}px`;
    frame.style.height = `${group.frameHeight}px`;
    frame.style.transform = `scale(${sx}, ${sy})`;
    return frame;
}

export const GroupRender = {
    className: 'element-group', // the box's class (text-styles.css)
    renderDom(domEl, el, { rx }) {
        el.children = el.children || [];
        if (!el.frameWidth) el.frameWidth = el.width;
        if (!el.frameHeight) el.frameHeight = el.height;

        const frame = createGroupFrame(el);
        el.children.forEach(child => frame.appendChild(rx.element(child, 'group-child')));
        domEl.appendChild(frame);
    },

    exportInner(el, { rx }) {
        const { sx, sy } = groupScale(el);
        const children = (el.children || []).map(rx.elementHtml).join('');
        return `<div style="position:absolute; left:0; top:0; width:${el.frameWidth}px; height:${el.frameHeight}px;`
            + ` transform:scale(${sx}, ${sy}); transform-origin:0 0;">${children}</div>`;
    },
};
