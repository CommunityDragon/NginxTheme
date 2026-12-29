// The lines of a text that changed, each beside what it was before: a line is only compared with the one
// that takes its place.
import { sharedPart } from "./rewritten.ts";

export interface SentencePair {
  /** "" for a line that is new */
  from: string;
  /** "" for a line that is gone */
  to: string;
}

/** lines that share less of their letters than this are not the same line with other words */
const ALIKE = 0.5;

const linesOf = (text: string) => text.split("\n").filter((line) => line.trim() !== "");

/** all lines in reading order; lines that share little are together when they are in the same place */
export function sentencePairs(before: string, after: string): SentencePair[] {
  const old = linesOf(before);
  const now = linesOf(after);
  const alike = old.map((from) => now.map((to) => sharedPart(from, to)));
  const best = bestTotals(alike, old.length, now.length);

  const pairs: SentencePair[] = [];
  let gone: string[] = [];
  let come: string[] = [];
  const flush = () => {
    for (let index = 0; index < Math.max(gone.length, come.length); index += 1) {
      pairs.push({ from: gone[index] ?? "", to: come[index] ?? "" });
    }
    gone = [];
    come = [];
  };

  let i = 0;
  let j = 0;
  while (i < old.length && j < now.length) {
    const isPair = alike[i][j] >= ALIKE && best[i][j] === best[i + 1][j + 1] + alike[i][j];
    if (isPair) {
      flush();
      pairs.push({ from: old[i], to: now[j] });
      i += 1;
      j += 1;
    } else if (best[i + 1][j] >= best[i][j + 1]) {
      gone.push(old[i]);
      i += 1;
    } else {
      come.push(now[j]);
      j += 1;
    }
  }

  gone.push(...old.slice(i));
  come.push(...now.slice(j));
  flush();
  return pairs;
}

/** best[i][j]: how much the lines from old[i] and now[j] on can share, when their order stays */
function bestTotals(alike: number[][], oldCount: number, nowCount: number) {
  const best = Array.from({ length: oldCount + 1 }, () => new Array<number>(nowCount + 1).fill(0));
  for (let i = oldCount - 1; i >= 0; i -= 1) {
    for (let j = nowCount - 1; j >= 0; j -= 1) {
      const together = alike[i][j] >= ALIKE ? best[i + 1][j + 1] + alike[i][j] : 0;
      best[i][j] = Math.max(together, best[i + 1][j], best[i][j + 1]);
    }
  }
  return best;
}
