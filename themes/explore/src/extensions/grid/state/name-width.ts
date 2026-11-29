// The width of a card name's text: each character's advance, read once from a hidden name box (a
// canvas does not always pick the page's font). Kerning only makes the real text narrower.

/** measures names in a hidden .cn box appended to `grid` */
export function nameWidth(grid: HTMLElement) {
  const d = document;
  const advances = new Map<string, number>();
  const box = d.createElement("div");
  box.className = "cn";
  box.ariaHidden = "true";
  box.style.cssText =
    "position:absolute;top:0;left:0;visibility:hidden;white-space:pre;display:block;height:auto";
  grid.append(box);
  const learn = (s: string) => {
    const add = [...new Set(s)].filter((c) => !advances.has(c));
    box.replaceChildren(
      ...add.map((c) => {
        const e = d.createElement("span");
        e.textContent = c;
        return e;
      }),
    );
    add.forEach((c, i) => {
      advances.set(c, box.children[i].getBoundingClientRect().width);
    });
  };
  // no allocation once every character is known (measure() runs it over the whole folder)
  const width = (s: string): number => {
    let w = 0;
    for (const c of s) {
      const v = advances.get(c);
      if (v === undefined) {
        learn(s);
        return width(s);
      }
      w += v;
    }
    return w;
  };
  return {
    width,
    /** forget the advances: the name box changed width (density, a new font size) */
    clear: () => advances.clear(),
  };
}
