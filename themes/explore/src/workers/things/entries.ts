// Reads a large JSON object one entry at a time while it arrives. All of it at once would take several times the
// memory of the file, for the few entries that somebody wants.

const BACKSLASH = "\\".charCodeAt(0);

/** what a byte does outside of a text, by its number */
const Sign = { quote: 1, opens: 2, closes: 3, comma: 4 };

const SIGNS = new Uint8Array(256);

for (const [signs, sign] of [
  ['"', Sign.quote],
  ["{[", Sign.opens],
  ["}]", Sign.closes],
  [",", Sign.comma],
] as const) {
  for (const text of signs) {
    SIGNS[text.charCodeAt(0)] = sign;
  }
}

/** what a byte is for the entries: the first one begins after it, or one ends before it */
const Edge = { none: 0, begins: 1, ends: 2 };

/** the game's class is the last thing in an object, and this many bytes are enough for it */
const TAIL = 120;
const CLASS = /"__type":\s*"([^"]*)"\s*}\s*$/;

/** Hands over the name and the value of each entry of the object whose bytes come in `chunks`. One whose class `isWanted`
 *  does not want is not even parsed */
export async function* entriesOf(
  chunks: AsyncIterable<Uint8Array>,
  isWanted: (type: string) => boolean,
): AsyncGenerator<[string, unknown]> {
  const decoder = new TextDecoder();
  const edgeAt = createScanner();
  /** what is there of the entry that has begun */
  let kept: Uint8Array[] = [];

  for await (const chunk of chunks) {
    let from = 0;
    for (let i = 0; i < chunk.length; i += 1) {
      const edge = edgeAt(chunk[i]);
      if (edge === Edge.ends) {
        const entry = parseEntry([...kept, chunk.subarray(from, i)], decoder, isWanted);
        kept = [];
        if (entry) {
          yield entry;
        }
      }
      from = edge === Edge.none ? from : i + 1;
    }
    // the chunk's own memory may be used again
    kept.push(chunk.slice(from));
  }
}

/** goes through the bytes one after the other */
function createScanner() {
  let depth = 0;
  let isText = false;
  let isEscaped = false;

  return (byte: number) => {
    const sign = SIGNS[byte];
    if (isText) {
      isText = isEscaped || sign !== Sign.quote;
      isEscaped = !isEscaped && byte === BACKSLASH;
      return Edge.none;
    }

    switch (sign) {
      case Sign.quote:
        isText = true;
        return Edge.none;
      case Sign.opens:
        depth += 1;
        return depth === 1 ? Edge.begins : Edge.none;
      case Sign.closes:
        depth -= 1;
        return depth === 0 ? Edge.ends : Edge.none;
      case Sign.comma:
        return depth === 1 ? Edge.ends : Edge.none;
      default:
        return Edge.none;
    }
  };
}

function parseEntry(
  parts: Uint8Array[],
  decoder: TextDecoder,
  isWanted: (type: string) => boolean,
): [string, unknown] | undefined {
  const bytes = joined(parts);
  const type = CLASS.exec(decoder.decode(bytes.subarray(-TAIL)))?.[1];
  if (type !== undefined && !isWanted(type)) {
    return undefined;
  }
  const text = decoder.decode(bytes).trim();
  return text === "" ? undefined : Object.entries(JSON.parse(`{${text}}`))[0];
}

function joined(parts: Uint8Array[]) {
  if (parts.length === 1) {
    return parts[0];
  }
  const all = new Uint8Array(parts.reduce((sum, { length }) => sum + length, 0));
  let place = 0;
  for (const part of parts) {
    all.set(part, place);
    place += part.length;
  }
  return all;
}
