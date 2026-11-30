// How results from the worker become what is on screen.
import type { Hit } from "../../../lib/search/search-index";
import type { FromWorker } from "../../../workers/search/protocol";
import type { ShownResults } from "./types";

/** new rows a provisional update may put above rows already shown */
const MAX_NEW_ABOVE = 3;
/** provisional results: rank order, the chosen row (chosenPath) kept at its place, and at most
 *  `maxNewAbove` new rows placed among the ones already shown; the rest wait below for the next
 *  update. The final results pass no limit: all in rank order, but the chosen row still stays
 *  where it is, so the list never jumps to wherever its real rank put it */
function settle(
  shown: Hit[],
  ranked: Hit[],
  chosenPath: string,
  limit: number,
  maxNewAbove = MAX_NEW_ABOVE,
): Hit[] {
  const shownPaths = new Set(shown.map((hit) => hit.path));
  const placed: Hit[] = [];
  const deferred: Hit[] = [];
  let newCount = 0;
  for (const hit of ranked) {
    if (hit.path === chosenPath) continue;
    if (!shownPaths.has(hit.path) && placed.length < shown.length && newCount++ >= maxNewAbove)
      deferred.push(hit);
    else placed.push(hit);
  }
  const pinIndex = chosenPath ? shown.findIndex((hit) => hit.path === chosenPath) : -1;
  if (pinIndex >= 0) placed.splice(Math.min(pinIndex, placed.length), 0, shown[pinIndex]);
  return placed.concat(deferred).slice(0, limit);
}

/** how many of the first rows changed place: new ones, plus the fewest that must move for the old
 *  ones to be in the new order (shifting down to make room does not count) */
function churn(before: Hit[], after: Hit[], count: number): number {
  const oldIndexOf = new Map(before.slice(0, count).map((hit, i) => [hit.path, i]));
  const oldOrder: number[] = [];
  let newCount = 0;
  for (const hit of after.slice(0, count)) {
    const oldIndex = oldIndexOf.get(hit.path);
    if (oldIndex === undefined) newCount++;
    else oldOrder.push(oldIndex);
  }
  // longest increasing run: the rows that can stay put
  const runTails: number[] = [];
  for (const position of oldOrder) {
    let low = 0;
    let high = runTails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (runTails[middle] < position) low = middle + 1;
      else high = middle;
    }
    runTails[low] = position;
  }
  return newCount + oldOrder.length - runTails.length;
}

/** the question a result answers (what was sent) */
export interface Sent {
  /** the text searched */
  query: string;
  /** the folder searched ("" = the whole patch) */
  folder: string;
  /** the most rows asked for */
  limit: number;
}

/** the next screen state for a worker result `message`, given what is `shown` and the row the
 *  user chose (`chosenPath`) */
export function nextShownResults(
  shown: ShownResults | null,
  message: Extract<FromWorker, { type: "result" }>,
  sent: Sent,
  chosenPath: string,
): ShownResults {
  const result = message.result;
  const isFinal = result.done && (!result.partial || !!result.settled);
  const isExact = result.done && !result.partial;
  // the same question as on screen: same text, scope, and folder found (or not)
  const sameQuestion =
    !!shown &&
    shown.query === sent.query &&
    shown.folder === sent.folder &&
    shown.found === message.scope &&
    !shown.wait &&
    !message.wait;
  const next: ShownResults = {
    items: result.items,
    // still counting: the number only goes up until it is exact
    total: sameQuestion && !isExact && shown ? Math.max(shown.total, result.total) : result.total,
    isFinal,
    isExact,
    query: sent.query,
    folder: sent.folder,
    found: message.scope,
    wait: message.wait,
    fadeCount: shown?.fadeCount,
  };
  if (sameQuestion && shown) {
    // still indexing or ranking: better matches take their place a few at a time
    if (!isFinal) next.items = settle(shown.items, result.items, chosenPath, sent.limit);
    // final: rank order, the row the user is on stays put (until the next key)
    else if (chosenPath)
      next.items = settle(shown.items, result.items, chosenPath, sent.limit, Infinity);
    // most of what is on screen changed: one fade reads better than rows sliding everywhere
    const compared = Math.min(shown.items.length, 12);
    if (compared && churn(shown.items, next.items, compared) * 2 > compared)
      next.fadeCount = (shown.fadeCount || 0) + 1;
  }
  return next;
}
