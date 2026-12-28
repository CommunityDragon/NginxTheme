// Reads one of our files for an added extension: through the page's own fetch, without the
// visitor's sign-in, from our file hosts only and up to a size.
import { fileAddress } from "./addresses";
import { LIMITS } from "./protocol";

export interface FileContent {
  bytes: ArrayBuffer;
  /** its content type */
  type: string;
}

/** a reader for one extension: it also counts what all its files on this page add up to */
export function fileReader(signal: AbortSignal) {
  let total = 0;

  return async function readFile(url: string): Promise<FileContent> {
    const address = fileAddress(url, location.href);
    if (address === null) {
      throw new Error("only files of CommunityDragon can be read");
    }
    if (total > LIMITS.allFileBytes) {
      throw new Error("too much was read on this page");
    }

    const response = await fetch(address, {
      credentials: "omit",
      // a file of ours never sends anyone elsewhere
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal,
    });

    if (!response.ok) {
      throw new Error(`the server answered ${response.status}`);
    }
    const bytes = await readBytes(response);
    total += bytes.byteLength;
    return { bytes, type: response.headers.get("content-type") ?? "" };
  };
}

/** the body, given up as soon as it is over the limit */
async function readBytes(response: Response): Promise<ArrayBuffer> {
  const announced = Number(response.headers.get("content-length") ?? 0);
  const reader = response.body?.getReader();
  if (announced > LIMITS.fileBytes || !reader) {
    reader?.cancel();
    throw new Error("the file is too large");
  }

  const parts: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > LIMITS.fileBytes) {
      reader.cancel();
      throw new Error("the file is too large");
    }
    parts.push(part.value);
  }
  return new Blob(parts as BlobPart[]).arrayBuffer();
}
