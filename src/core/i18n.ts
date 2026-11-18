// Translation for islands (lazy chunks only; core uses CD.t with inline English so the English
// dictionary never ships on the critical path). The English strings come from en.json at build
// time through the virtual module; other locales are already in CD.L from the blocking script.
import en from "virtual:cd-en";

export const t = (k: string, v?: Record<string, string | number>): string => {
  const s = window.CD.L?.[k] || en[k] || k;
  return v ? window.CD.f(s, v) : s;
};
