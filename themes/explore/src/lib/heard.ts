// A file that the server may never send: a request without a limit leaves its page waiting for good.
import { ServiceError } from "./service.ts";

/** so long without a single byte, and nothing more is expected */
export const SILENCE_MS = 30_000;

/** The answer of the server. It fails once nothing has come for `silence`, before the first byte or between two of
 *  them, however long the whole takes; and when the view has `ended` */
export async function fetchHeard(url: string, ended: AbortSignal, silence = SILENCE_MS) {
  const silent = new AbortController();
  let timer = 0;
  const stopTimer = () => globalThis.clearTimeout(timer);
  const heard = () => {
    stopTimer();
    timer = globalThis.setTimeout(() => silent.abort(), silence) as unknown as number;
  };

  heard();
  try {
    const response = await fetch(url, { signal: AbortSignal.any([ended, silent.signal]) });
    if (!response.ok || !response.body) {
      throw new ServiceError(response.status);
    }
    const chunks = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        heard();
        controller.enqueue(chunk);
      },
      flush: stopTimer,
    });
    return new Response(response.body.pipeThrough(chunks), { headers: response.headers });
  } catch (error) {
    stopTimer();
    throw error;
  }
}

/** the server was given up, and did not say no */
export const isSilence = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

/** a JSON file */
export async function readHeard<T>(url: string, ended: AbortSignal): Promise<T> {
  const response = await fetchHeard(url, ended);
  return (await response.json()) as T;
}
