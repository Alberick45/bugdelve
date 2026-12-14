// Helpers for the puzzle bank. A bank ENTRY is one single-bug function/class with several VARIANTS.
// Placeholders: "{fn}" in any string is replaced with one of the entry's `names`.
// tests are [call, expect, opts?] where opts = { setup, raises }.
export const V = (task, hint, buggy, fixed, tests) => ({ task, hint, buggy, fixed, tests });
export const E = (id, tier, names, tag, story, variants, opts = {}) => ({ id, tier, names, tag, story, variants, fog: !!opts.fog, boss: opts.boss !== false });