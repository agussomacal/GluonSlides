// ============================================================
// core/versionTexts.js — A slide's name, its section's and its notes in
// the version shown (core/gl/versions.js: name blocks, notes' blocks),
// read and written: what is typed in a version other than the default
// goes to that version (as an object's words: core/versionView.js), in
// the default to the slide itself. A page's title is its slide's. Project
// p's state; no DOM.
//
//   slideTitle(slide, p) / setSlideTitle(slide, value, p)
//   slideSkipped(slide, p)          hidden:yes in the version shown
//   sectionTitle(index, p) / setSectionTitle(index, value, p)
//   slideNotes(slide, p) / setSlideNotes(slide, text, p)
//   nameTranslated(holder, p)       its name given in the language shown
// ============================================================

import { state } from './state.js';
import { chosen, nonDefault, slideIn, targetBlock, pruneBlocks, applyingBlocks, splitNotes, joinNotes, notesIn } from './gl/versions.js';

/** The slide's (a page's) name in the version shown. */
export function slideTitle(slide, p = state) {
    return slide ? slideIn(slide, chosen(p)).title : '';
}

/** Is the slide skipped in the version shown (hidden:yes)? */
export function slideSkipped(slide, p = state) {
    return Boolean(slide && slideIn(slide, chosen(p)).hidden);
}

/** Sets the name: the version shown's, or (the default shown) the slide's own. */
export function setSlideTitle(slide, value, p = state) {
    if (!slide) return;
    if (!nonDefault(p).length) { slide.title = value; return; }
    const block = targetBlock(slide, p, true);
    block.params = block.params || {};
    if (String(value).trim() === '') delete block.params.title; else block.params.title = value;
    pruneBlocks(slide);
}

/** The first slide of the section slide `index` is in (where its names in other versions are kept). */
function sectionStart(index, p) {
    const slides = p.slides || [];
    const name = slides[index] && slides[index].section;
    if (!name) return null;
    let i = index;
    while (i > 0 && slides[i - 1].section === name) i--;
    return slides[i];
}

/** The name of slide `index`'s section in the version shown ('' without one). */
export function sectionTitle(index, p = state) {
    const first = sectionStart(index, p);
    if (!first) return '';
    return slideIn({ title: first.section, versions: first.sectionVersions }, chosen(p)).title || '';
}

/** Sets the section's name in the version shown (not the default: the editor renames the section itself). */
export function setSectionTitle(index, value, p = state) {
    const first = sectionStart(index, p);
    if (!first || !nonDefault(p).length) return;
    const holder = { versions: first.sectionVersions || [] };
    const block = targetBlock(holder, p, true);
    block.params = block.params || {};
    if (String(value).trim() === '') delete block.params.title; else block.params.title = value;
    pruneBlocks(holder);
    if (holder.versions && holder.versions.length) first.sectionVersions = holder.versions;
    else delete first.sectionVersions;
}

/** The slide's notes in the version shown. */
export function slideNotes(slide, p = state) {
    return slide ? notesIn(slide.notes, chosen(p)) : '';
}

/** Sets the notes: the version shown's, or (the default shown) the slide's own; their other versions kept. */
export function setSlideNotes(slide, text, p = state) {
    if (!slide) return;
    const { text: own, versions } = splitNotes(slide.notes);
    const holder = { versions };
    if (!nonDefault(p).length) {
        const joined = joinNotes(text, versions);
        if (joined.trim()) slide.notes = joined; else delete slide.notes;
        return;
    }
    const block = targetBlock(holder, p, true);
    if (String(text).trim() === '') delete block.body; else block.body = String(text).replace(/\s+$/, '');
    pruneBlocks(holder);
    const joined = joinNotes(own, holder.versions || []);
    if (joined.trim()) slide.notes = joined; else delete slide.notes;
}

/** Is its name given in the language shown? (true when the default language is shown) */
export function nameTranslated(holder, p = state) {
    if (!nonDefault(p).some(v => v.name === 'lang')) return true;
    return applyingBlocks(holder, chosen(p)).some(b => b.name === 'lang' && b.params && b.params.title !== undefined);
}
