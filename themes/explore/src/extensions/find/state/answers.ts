// One question after the other: a new one ends the one before, whose answer never shows. When the service is busy it
// is asked again by itself, twice.
import { signal } from "@preact/signals";
import { FindError, type FoundPicture, type Trouble } from "./service.ts";

/** nothing asked, on its way, there, or why it is not */
export type Status = "idle" | "waiting" | "done" | Trouble;

export interface Answer {
  status: Status;
  /** while the next one is on its way, those of the question before can still be here */
  found: FoundPicture[];
}

/** a question to the service */
export type Ask = (stopped: AbortSignal) => Promise<FoundPicture[]>;

export interface AskOptions {
  /** waits so long for another question first, ms */
  rest?: number;
  /** what was found before stays until the answer is there */
  isKept?: boolean;
}

/** how long to wait before it asks a busy service again, ms */
const AGAIN_AFTER = [1500, 4000];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** the answers of a page, until it has `ended` */
export function createAnswers(ended: AbortSignal, pause = wait) {
  const answer = signal<Answer>({ status: "idle", found: [] });
  let running = new AbortController();

  /** nothing is asked any more; `shown` is what is there instead */
  function stop(shown: Answer = { status: "idle", found: [] }) {
    running.abort();
    answer.value = shown;
  }

  /** shows the answer when it is there, unless another question came after it */
  async function ask(question: Ask, { rest = 0, isKept = false }: AskOptions = {}) {
    stop({ status: "waiting", found: isKept ? answer.peek().found : [] });
    running = new AbortController();
    const stopped = AbortSignal.any([running.signal, ended]);
    if (rest > 0) {
      await pause(rest);
    }

    const next = stopped.aborted ? undefined : await patiently(question, stopped);
    if (next && !stopped.aborted) {
      answer.value = next;
    }
  }

  async function patiently(question: Ask, stopped: AbortSignal): Promise<Answer | undefined> {
    for (const ms of [...AGAIN_AFTER, undefined]) {
      const next = await answerTo(question, stopped);
      if (next.status !== "busy" || ms === undefined) {
        return next;
      }
      await pause(ms);
      if (stopped.aborted) {
        break;
      }
    }
    return undefined;
  }

  return { answer, ask, stop };
}

async function answerTo(question: Ask, stopped: AbortSignal): Promise<Answer> {
  try {
    return { status: "done", found: await question(stopped) };
  } catch (error) {
    return { status: error instanceof FindError ? error.trouble : "away", found: [] };
  }
}
