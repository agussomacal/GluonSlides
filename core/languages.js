// ============================================================
// core/languages.js — Languages a file can come in (a version named
// lang, core/gl/versions.js): their codes and their names, each in its
// own language (what a reader recognises in the language menu).
// ============================================================

export const LANGUAGES = [
    ['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'],
    ['pt', 'Português'], ['nl', 'Nederlands'], ['ca', 'Català'], ['eu', 'Euskara'], ['gl', 'Galego'],
    ['pl', 'Polski'], ['sv', 'Svenska'], ['da', 'Dansk'], ['no', 'Norsk'], ['fi', 'Suomi'],
    ['cs', 'Čeština'], ['el', 'Ελληνικά'], ['ro', 'Română'], ['hu', 'Magyar'], ['tr', 'Türkçe'],
    ['ru', 'Русский'], ['uk', 'Українська'], ['ar', 'العربية'], ['he', 'עברית'], ['hi', 'हिन्दी'],
    ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어'], ['id', 'Bahasa Indonesia'], ['vi', 'Tiếng Việt'],
];

/** A language's name in itself (Français), or its code when unknown. */
export function languageName(code) {
    const hit = LANGUAGES.find(([c]) => c === code);
    return hit ? hit[1] : code;
}
