// fetch for the lists, models and maps: a browser waits without end for a server that takes the question and stays
// silent, and the page would say "loading" until somebody leaves it.

const TICK_MS = 5000;
/** half a minute, counted in ticks so that the time a phone sleeps does not count */
const SILENT_TICKS = 6;
/** for a picture, which the browser asks for by itself */
export const SILENCE_MS = TICK_MS * SILENT_TICKS;
const SILENCE = "no answer";

/** what `answer` brings, unless nothing comes for that long: then `giveUp`, and fail as fetch does without a
 *  connection */
export async function unlessSilent<T>(answer: Promise<T>, giveUp: () => void): Promise<T> {
  let ticks = 0;
  let clock: ReturnType<typeof setInterval> | undefined;
  const silence = new Promise<never>((_, fail) => {
    clock = setInterval(() => {
      ticks += 1;
      if (ticks === SILENT_TICKS) {
        fail(new TypeError(SILENCE));
        giveUp();
      }
    }, TICK_MS);
  });

  try {
    return await Promise.race([answer, silence]);
  } finally {
    clearInterval(clock);
  }
}

/** the server was given up, and did not say no */
export const isSilence = (error: unknown) =>
  error instanceof TypeError && error.message === SILENCE;

/** the same bytes; only the time that somebody waits for them counts */
function watched(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const leave = () => {
    reader.cancel().catch(() => {});
  };
  return new ReadableStream<Uint8Array>(
    {
      async pull(out) {
        const { done, value } = await unlessSilent(reader.read(), leave);
        if (done) {
          out.close();
        } else {
          out.enqueue(value);
        }
      },
      cancel: (reason) => reader.cancel(reason),
    },
    { highWaterMark: 0 },
  );
}

/** Like fetch, but silence for half a minute before the answer is a failure like a lost connection. For who reads the
 *  answer into memory of their own, each step `unlessSilent`: a watched one always comes in new memory */
export async function fetchAnswer(url: string, init: RequestInit = {}): Promise<Response> {
  const { signal } = init;
  const ended = new AbortController();
  const leave = () => ended.abort(signal?.reason);
  signal?.addEventListener("abort", leave);
  if (signal?.aborted) {
    leave();
  }

  return unlessSilent(fetch(url, { ...init, signal: ended.signal }), () => ended.abort());
}

/** the same for silence within the answer */
export async function fetchWatched(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetchAnswer(url, init);
  return response.body ? new Response(watched(response.body), response) : response;
}
