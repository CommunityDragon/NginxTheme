// Reads a large JSON object one entry at a time while it arrives. All of it at once would take several times the
// memory of the file, for the few entries that somebody wants.

/** the bytes that count outside of a text, and the one that takes away what the next one means in it */
const [QUOTE, COMMA, BACKSLASH] = [...'",\\'].map((sign) => sign.charCodeAt(0));
const [OPEN_LIST, CLOSE_LIST, OPEN, CLOSE] = [..."[]{}"].map((sign) => sign.charCodeAt(0));

/** the game's class is the last thing in an object, and this many bytes are enough for it */
const TAIL = 120;
const CLASS = /"__type":\s*"([^"]*)"\s*}\s*$/;

/** whether somebody wants an entry, by its name and its class, "" for one without */
type IsWanted = (name: string, type: string) => boolean;

/** Hands over the name and the value of each entry of the object whose bytes come in `chunks`. One whose class `isWanted`
 *  does not want is not even parsed */
export async function* entriesOf(
  chunks: AsyncIterable<Uint8Array>,
  isWanted: (type: string) => boolean,
): AsyncGenerator<[string, unknown]> {
  for await (const [name, text] of textsOf(chunks, (_, type) => type === "" || isWanted(type))) {
    yield [name, JSON.parse(text)];
  }
}

/** the same with the values as they are in the file: text takes a fraction of the memory */
export async function* textsOf(
  chunks: AsyncIterable<Uint8Array>,
  isWanted: IsWanted,
): AsyncGenerator<[name: string, text: string]> {
  const nextEnd = createScanner();
  const decoder = new TextDecoder();
  /** what is there of the entry that has begun */
  let kept: Uint8Array[] = [];

  for await (const chunk of chunks) {
    let from = 0;
    for (let end = nextEnd(chunk, 0); end >= 0; end = nextEnd(chunk, from)) {
      const entry = readEntry(joined([...kept, chunk.subarray(from, end)]), decoder, isWanted);
      kept = [];
      from = end + 1;
      if (entry) {
        yield entry;
      }
    }
    // the chunk's own memory may be used again
    kept.push(chunk.slice(from));
  }
}

/** the class of an entry, "" for a value without one */
export const classOf = (text: string) => CLASS.exec(text.slice(-TAIL))?.[1] ?? "";

/** Goes through the bytes one after the other: says where the next entry in a chunk ends, -1 for none. What it is in the
 *  middle of goes on in the next chunk */
function createScanner() {
  let depth = 0;
  let isText = false;
  let isEscaped = false;

  return (chunk: Uint8Array, from: number) => {
    // this runs for millions of bytes: it calls nothing and leaves nothing behind
    for (let i = from; i < chunk.length; i += 1) {
      const byte = chunk[i];
      if (isText) {
        if (isEscaped) {
          isEscaped = false;
        } else if (byte === BACKSLASH) {
          isEscaped = true;
        } else if (byte === QUOTE) {
          isText = false;
        }
      } else if (byte === QUOTE) {
        isText = true;
      } else if (byte === OPEN || byte === OPEN_LIST) {
        depth += 1;
      } else if (byte === CLOSE || byte === CLOSE_LIST) {
        depth -= 1;
        if (depth === 0) {
          return i;
        }
      } else if (byte === COMMA && depth === 1) {
        return i;
      }
    }
    return -1;
  };
}

/** the entry in these bytes, undefined when there is none or nobody wants it */
function readEntry(
  bytes: Uint8Array,
  decoder: TextDecoder,
  isWanted: IsWanted,
): [string, string] | undefined {
  // before the first one is the bracket that opens the object
  const start = bytes.indexOf(QUOTE);
  if (start < 0) {
    return undefined;
  }
  const end = endOfText(bytes, start);
  const name: string = JSON.parse(decoder.decode(bytes.subarray(start, end + 1)));
  const type = classOf(decoder.decode(bytes.subarray(-TAIL)));
  if (!isWanted(name, type)) {
    return undefined;
  }
  const text = decoder.decode(bytes.subarray(end + 1));
  return [name, text.slice(text.indexOf(":") + 1).trim()];
}

/** the closing quote of a text. One after a backslash belongs to the text */
function endOfText(bytes: Uint8Array, start: number) {
  let end = start + 1;
  while (end < bytes.length && bytes[end] !== QUOTE) {
    end += bytes[end] === BACKSLASH ? 2 : 1;
  }
  return end;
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
