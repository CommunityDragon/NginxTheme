// Which patches of a thing's history its page tells: those up to the version of the page, and at first the newest few.
import { isMissing } from "../service.ts";
import { byVersion, TEST_SERVER } from "../versions.ts";
import { type Moment, type Part, thingHistory } from "./files.ts";
import type { HistoryOf } from "./own-names.ts";
import { withRawApart } from "./raw-values.ts";

const NUMBERED = /^\d/;

/** the patches up to the version a page is about ("lor/7.11.16" is "7.11.16"), and what is only on the test server on
 *  the pages of that server */
export const momentsUpTo = (version: string, moments: Moment[]) =>
  moments.filter(({ patch }) =>
    NUMBERED.test(patch)
      ? !NUMBERED.test(version) || byVersion(patch, version) <= 0
      : patch === TEST_SERVER && version === TEST_SERVER,
  );

/** the patches up to a version that changed a thing; none without a file, as most things never changed */
export async function historyUpTo({ game, version, place }: HistoryOf, signal: AbortSignal) {
  try {
    return momentsUpTo(version, await thingHistory(game, place, signal));
  } catch (error) {
    if (isMissing(error)) {
      return [];
    }
    throw error;
  }
}

/** so many changes are open at first */
const OPEN = 10;
/** a button for so few more would take as much room as they do */
const FEW = 3;

/** an ability that is new or gone can be all there is to say */
const changesOf = ({ changes }: Part) => Math.max(1, changes.length);

/** how much there is to read */
export const countChanges = (moments: Moment[]) =>
  moments.flatMap(({ parts }) => parts).reduce((sum, part) => sum + changesOf(part), 0);

/** the newest patches that fit, whole; one that alone is too long has only its first changes */
export function newestFew(moments: Moment[]): Moment[] {
  if (countChanges(moments) <= OPEN + FEW) {
    return moments;
  }

  const fits = (_: Moment, place: number) => countChanges(moments.slice(0, place + 1)) <= OPEN;
  const whole = moments.filter(fits);
  return whole.length > 0 ? whole : [beginningOf(moments[0])];
}

/** a patch with its first changes, in the order in which they are read */
function beginningOf({ patch, parts }: Moment): Moment {
  const begun: Part[] = [];
  let left = OPEN;
  for (const part of parts) {
    if (left > 0) {
      const { told, raw } = withRawApart(part.changes);
      begun.push({ ...part, changes: [...told, ...raw].slice(0, left) });
      left -= changesOf(part);
    }
  }
  return { patch, parts: begun };
}
