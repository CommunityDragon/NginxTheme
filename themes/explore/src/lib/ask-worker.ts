// One question to a worker that nobody needs after that.

/** The worker's first answer; undefined when `stopped` comes before it. The worker ends then, and its memory goes with
 *  it */
export function askWorker<Reply>(worker: Worker, question: unknown, stopped: AbortSignal) {
  const over = new AbortController();
  const answer = new Promise<Reply | undefined>((resolve, reject) => {
    worker.addEventListener("message", ({ data }: MessageEvent<Reply>) => resolve(data));
    worker.addEventListener("error", ({ message }) => reject(new Error(message)));
    stopped.addEventListener("abort", () => resolve(undefined), { signal: over.signal });
  });
  worker.postMessage(question);
  return answer.finally(() => {
    worker.terminate();
    // `stopped` may stay for long, and what listens to it would keep the answer
    over.abort();
  });
}
