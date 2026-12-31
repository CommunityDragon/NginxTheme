// Names one after another, the way the page's language writes a list.

/** "Jinx, Vi", and "金克丝、蔚" in Chinese and Japanese */
export const nameList = (names: readonly string[]) =>
  names.join(/^(?:zh|ja)/.test(window.CD.lang) ? "、" : ", ");
