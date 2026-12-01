// The network side of a preview: read the start of a file and stop, or count a .bin.json's objects
// as it streams by.

/** read at most `maxBytes` bytes, then cancel (nginx ignores Range on gzipped files); `each` gets
 *  the text as it comes instead of it being kept. s: the text read; full: it is the whole file */
export async function read(
  url: string,
  maxBytes: number,
  each?: (chunk: string) => void,
): Promise<{ text: string; full: boolean }> {
  const response = await fetch(url, { headers: { Range: `bytes=0-${maxBytes - 1}` } });
  if (!response.ok || !response.body) {
    throw new Error(String(response.status));
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytesRead = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      const rest = decoder.decode();
      text += rest;
      each?.(rest);
      // 206 means the server cut it at our range: full only if it says the file is that small
      const totalBytes = /\/(\d+)$/.exec(response.headers.get("content-range") || "")?.[1];
      return {
        text,
        full: response.status !== 206 || (totalBytes !== undefined && +totalBytes <= maxBytes),
      };
    }
    bytesRead += value.length;
    const part = decoder.decode(value, { stream: true });
    each?.(part);
    if (!each) {
      text += part;
    }
    if (bytesRead >= maxBytes) {
      reader.cancel().catch(() => {});
      return { text: text.slice(0, maxBytes), full: false };
    }
  }
}

/** counts top-level keys of a JSON object while it streams (skipping "__linked"), O(1) memory:
 *  feed() it each chunk, read n */
export function counter() {
  let depth = 0;
  let inString = false;
  let escaped = false;
  let key = "";
  let atTopLevel = false;
  let count = 0;

  return {
    feed(chunk: string) {
      for (let i = 0; i < chunk.length; i++) {
        const code = chunk.charCodeAt(i);
        if (inString) {
          if (escaped) {
            escaped = false;
          } else if (code === 92) {
            escaped = true;
          } else if (code === 34) {
            inString = false;
          } else if (atTopLevel && key.length < 9) {
            key += chunk[i];
          }
          continue;
        }
        if (code === 34) {
          inString = true;
          atTopLevel = depth === 1;
          key = "";
        } else if (code === 123 || code === 91) {
          depth++;
        } else if (code === 125 || code === 93) {
          depth--;
        } else if (code === 58 && depth === 1 && key !== "__linked") {
          count++;
        }
      }
    },
    get count() {
      return count;
    },
  };
}
