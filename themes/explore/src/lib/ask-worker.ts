// One question to a worker that nobody needs after that.

/** The worker's first answer; undefined when `stopped` comes before it. The worker ends then, and its memory goes with
 *  it */
export function askWorker<Reply>(worker: Worker, question: unknown, stopped: AbortSignal) {
  const answer = new Promise<Reply | undefined>((resolve, reject) => {
    worker.addEventListener("message", ({ data }: MessageEvent<Reply>) => resolve(data));
    worker.addEventListener("error", ({ message }) => reject(new Error(message)));
    stopped.addEventListener("abort", () => resolve(undefined), { once: true });
  });
  worker.postMessage(question);
  return answer.finally(() => worker.terminate());
}
