// fetch for the lists, models and maps: a browser waits without end for a server that takes the question and stays
// silent, and the page would say "loading" until somebody leaves it.

const TICK_MS = 5000;
/** half a minute, counted in ticks so that the time a phone sleeps does not count */
const SILENT_TICKS = 6;

/** what `answer` brings, unless nothing comes for that long: then `giveUp`, and fail as fetch does without a
 *  connection */
async function unlessSilent<T>(answer: Promise<T>, giveUp: () => void): Promise<T> {
  let ticks = 0;
  let clock: ReturnType<typeof setInterval> | undefined;
  const silence = new Promise<never>((_, fail) => {
    clock = setInterval(() => {
      ticks += 1;
      if (ticks === SILENT_TICKS) {
        fail(new TypeError("no answer"));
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

/** like fetch, but silence for half a minute, before the answer or within it, is a failure like a lost connection */
export async function fetchWatched(url: string, init: RequestInit = {}): Promise<Response> {
  const { signal } = init;
  const ended = new AbortController();
  const leave = () => ended.abort(signal?.reason);
  signal?.addEventListener("abort", leave);
  if (signal?.aborted) {
    leave();
  }

  const response = await unlessSilent(fetch(url, { ...init, signal: ended.signal }), () =>
    ended.abort(),
  );
  return response.body ? new Response(watched(response.body), response) : response;
}
