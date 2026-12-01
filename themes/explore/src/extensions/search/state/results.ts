// How results from the worker become what is on screen.
import type { Hit } from "../../../lib/search/search-index";
import type { FromWorker } from "../../../workers/search/protocol";
import type { ShownResults } from "./types";

/** new rows a provisional update may put above rows already shown */
const MAX_NEW_ABOVE = 3;
/** the first rows compared for a fade (about what is on screen) */
const FADE_CHECK_ROWS = 12;

/** the question a result answers (what was sent) */
export interface Sent {
  /** the text searched */
  query: string;
  /** the folder searched ("" = the whole patch) */
  folder: string;
  /** the most rows asked for */
  limit: number;
}

/** what a result is placed by: the question it answers, and the row the user chose (its path; ""
 *  for none) */
export interface Placing {
  sent: Sent;
  chosenPath: string;
}

/** the next screen state for a worker result `message`, given what is `shown` */
export function nextShownResults(
  shown: ShownResults | null,
  message: Extract<FromWorker, { type: "result" }>,
  placing: Placing,
): ShownResults {
  const { result } = message;
  const { sent } = placing;
  const next: ShownResults = {
    items: result.items,
    total: result.total,
    isFinal: result.done && (!result.partial || result.settled === true),
    isExact: result.done && !result.partial,
    query: sent.query,
    folder: sent.folder,
    found: message.scope,
    wait: message.wait,
    fadeCount: shown?.fadeCount,
  };
  if (shown !== null && isSameQuestion(shown, message, sent)) {
    carryOn(next, shown, placing);
  }
  return next;
}

/** the same question as on screen: same text, scope, and folder found (or not) */
function isSameQuestion(
  shown: ShownResults,
  message: Extract<FromWorker, { type: "result" }>,
  sent: Sent,
) {
  const isSameAsked = shown.query === sent.query && shown.folder === sent.folder;
  const isSameFound = shown.found === message.scope && !shown.wait && !message.wait;
  return isSameAsked && isSameFound;
}

/** the next answer to the question on screen carries on from it: the count only goes up, the rows
 *  settle among the ones shown, and a mostly new order fades in once */
function carryOn(next: ShownResults, shown: ShownResults, { sent, chosenPath }: Placing) {
  if (!next.isExact) {
    // still counting: the number only goes up until it is exact
    next.total = Math.max(shown.total, next.total);
  }
  if (!next.isFinal) {
    // still indexing or ranking: better matches take their place a few at a time
    const rules = { chosenPath, limit: sent.limit, maxNewAbove: MAX_NEW_ABOVE };
    next.items = settle(shown.items, next.items, rules);
  } else if (chosenPath) {
    // final: rank order, the row the user is on stays put (until the next key)
    const rules = { chosenPath, limit: sent.limit, maxNewAbove: Infinity };
    next.items = settle(shown.items, next.items, rules);
  }
  // most of what is on screen changed: one fade reads better than rows sliding everywhere
  const compared = Math.min(shown.items.length, FADE_CHECK_ROWS);
  const isMostlyNew = compared > 0 && churn(shown.items, next.items, compared) * 2 > compared;
  if (isMostlyNew) {
    next.fadeCount = (shown.fadeCount || 0) + 1;
  }
}

/** how the ranked rows settle among the ones shown */
interface SettleRules {
  /** the row the user chose: it keeps its place ("" for none) */
  chosenPath: string;
  /** the most rows kept */
  limit: number;
  /** new rows that may go above rows already shown (the rest wait below) */
  maxNewAbove: number;
}

/** provisional results: rank order, the chosen row kept at its place, and at most `maxNewAbove`
 *  new rows placed among the ones already shown; the rest wait below for the next update. The
 *  final results pass no limit: all in rank order, but the chosen row still stays where it is, so
 *  the list never jumps to wherever its real rank put it */
function settle(shown: Hit[], ranked: Hit[], { chosenPath, limit, maxNewAbove }: SettleRules) {
  const shownPaths = new Set(shown.map((hit) => hit.path));
  const placed: Hit[] = [];
  const deferred: Hit[] = [];
  let newCount = 0;
  for (const hit of ranked) {
    if (hit.path === chosenPath) {
      continue;
    }
    const isNewAboveShown = !shownPaths.has(hit.path) && placed.length < shown.length;
    if (isNewAboveShown) {
      newCount += 1;
    }
    if (isNewAboveShown && newCount > maxNewAbove) {
      deferred.push(hit);
    } else {
      placed.push(hit);
    }
  }
  const pinIndex = chosenPath ? shown.findIndex((hit) => hit.path === chosenPath) : -1;
  if (pinIndex >= 0) {
    placed.splice(Math.min(pinIndex, placed.length), 0, shown[pinIndex]);
  }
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
    if (oldIndex === undefined) {
      newCount += 1;
    } else {
      oldOrder.push(oldIndex);
    }
  }
  return newCount + oldOrder.length - longestRising(oldOrder);
}

/** the length of the longest increasing run in order: the rows that can stay put */
function longestRising(order: number[]) {
  const runTails: number[] = [];
  for (const position of order) {
    let low = 0;
    let high = runTails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (runTails[middle] < position) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    runTails[low] = position;
  }
  return runTails.length;
}
