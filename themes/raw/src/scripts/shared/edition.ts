// The page's edition: the global one, in English, or the Chinese one, whose every address starts
// with /cn/. Both list the same files; the server strips /cn before it looks for the folder. The
// Chinese pages carry their words (`cnWords`, written in by tooling/vite/chinese.ts from
// src/i18n/zh-CN.json), so the global ones hold none of this but t().

/**
 * What a link to a page of raw starts with: "/cn" in the Chinese edition, "" in the global one.
 * Files, /json/ and thumbnails are the same for both, so their addresses go without.
 */
export const base = /^\/cn(?=\/|$)/.exec(location.pathname)?.[0] ?? "";

const words = window.cnWords;

/** Whether this is the Chinese edition. */
export const isChinese = words !== undefined;

/**
 * `english` in the page's language, with each {0}, {1}, ... replaced by that value of `values`. The
 * values go in as they are: escape one that goes into HTML first.
 */
export const t = (english: string, ...values: (string | number)[]) =>
  (words?.[english] ?? english).replace(/\{(\d)\}/g, (_place, index) => String(values[index]));
