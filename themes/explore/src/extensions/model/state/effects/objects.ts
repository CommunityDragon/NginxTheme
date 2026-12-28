// Finds one object in the text of a .bin.json without reading the rest: what a champion's skins share is a
// file of up to 18 MB, with their effects and some of their materials.

/** the object a .bin.json has under a name, without reading the rest of it */
export function objectNamed(text: string, name: string): unknown {
  const wanted = JSON.stringify(name);
  for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + 1)) {
    const colon = /\s*:\s*\{/y;
    colon.lastIndex = at + wanted.length;
    if (colon.test(text)) {
      const start = colon.lastIndex - 1;
      return JSON.parse(text.slice(start, endOfObject(text, start)));
    }
  }
  return undefined;
}

const [QUOTE, OPEN, CLOSE] = [...'"{}'].map((letter) => letter.charCodeAt(0));

/** the place after the bracket that closes the object */
function endOfObject(text: string, start: number) {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === QUOTE) {
      i = endOfString(text, i);
    } else if (code === OPEN) {
      depth += 1;
    } else if (code === CLOSE) {
      depth -= 1;
      if (depth === 0) {
        return i + 1;
      }
    }
  }
  return text.length;
}

/** the closing quote of a string. One after a backslash belongs to the string */
function endOfString(text: string, start: number) {
  let end = text.indexOf('"', start + 1);
  while (end > 0 && text[end - 1] === "\\") {
    end = text.indexOf('"', end + 1);
  }
  return end < 0 ? text.length : end;
}
