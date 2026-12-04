// ============================================================
// editor/pasteIds.js — What pasted copies refer to: objects hanging
// from a glue pasted with them hang from the copy (editor/clipboard.js
// for objects, a type's pastePages for pages).
// ============================================================

/**
 * Pasted objects hanging from a glue pasted with them hang from the copy:
 * an id (on:20) becomes the copy's id; a named glue pasted where its
 * name is taken gets a new name, and its pasted members follow.
 */
export function remapGlueRefs(copies, idMap, existing = []) {
    const byOld = new Map([...idMap].map(([o, n]) => [String(o), n]));
    const taken = new Set(existing.filter(e => e.type === 'glue' && e.name).map(e => e.name));
    const renamed = new Map();
    copies.forEach(c => {
        if (c.type !== 'glue' || !c.name || !taken.has(c.name)) return;
        let n = 2;
        while (taken.has(`${c.name}${n}`) || copies.some(x => x.name === `${c.name}${n}`)) n++;
        renamed.set(c.name, `${c.name}${n}`);
        taken.add(`${c.name}${n}`);
        c.name = `${c.name}${n}`;
    });
    copies.forEach(c => {
        if (c.on === undefined || c.on === null) return;
        const key = String(c.on);
        if (byOld.has(key)) c.on = String(byOld.get(key));
        else if (renamed.has(key)) c.on = renamed.get(key);
    });
}
