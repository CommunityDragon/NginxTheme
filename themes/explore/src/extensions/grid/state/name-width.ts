// The width of a card name's text: each character's advance, read once from a hidden name box (a
// canvas does not always pick the page's font). Kerning only makes the real text narrower.

/** measures names in a hidden .card__name box appended to `grid` */
export function nameWidth(grid: HTMLElement) {
  const doc = document;
  const advances = new Map<string, number>();

  const box = doc.createElement("div");
  box.className = "card__name";
  box.ariaHidden = "true";
  box.style.cssText =
    "position:absolute;top:0;left:0;visibility:hidden;white-space:pre;display:block;height:auto";
  grid.append(box);

  const learn = (text: string) => {
    const unknown = [...new Set(text)].filter((char) => !advances.has(char));
    box.replaceChildren(
      ...unknown.map((char) => {
        const span = doc.createElement("span");
        span.textContent = char;
        return span;
      }),
    );
    unknown.forEach((char, i) => {
      advances.set(char, box.children[i].getBoundingClientRect().width);
    });
  };

  // no allocation once every character is known (measure() runs it over the whole folder)
  const width = (text: string): number => {
    let w = 0;
    for (const char of text) {
      const advance = advances.get(char);
      if (advance === undefined) {
        learn(text);
        return width(text);
      }
      w += advance;
    }
    return w;
  };

  return {
    width,
    /** forget the advances: the name box changed width (density, a new font size) */
    clear: () => advances.clear(),
  };
}
