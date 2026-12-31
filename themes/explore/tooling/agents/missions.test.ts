// The weekly missions of VALORANT (src/extensions/agents/state/missions.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Season } from "../../src/extensions/agents/state/files.ts";
import {
  lastActWith,
  type Mission,
  weeksAround,
  weeksOf,
} from "../../src/extensions/agents/state/missions.ts";

const act = (id: string, start: string, end: string, isPlayed = true) =>
  ({ id, name: id, start, end, ranked: isPlayed ? { borders: [] } : null }) as unknown as Season;

const BEFORE = act("before", "2026-08-19T00:00:00Z", "2026-10-14T00:00:00Z");
const TODAY = act("today", "2026-10-14T00:00:00Z", "2027-01-06T00:00:00Z");
const YEAR = act("year", "2026-01-07T00:00:00Z", "2027-01-06T00:00:00Z", false);
const NEXT = act("next", "2027-01-06T00:00:00Z", "2027-03-17T00:00:00Z");
const ACTS = [NEXT, YEAR, BEFORE, TODAY];

const mission = (id: string, start: string | null, type = "weekly"): Mission => ({
  id,
  name: id,
  type,
  xp: 100,
  start,
  end: start && TODAY.end,
  goals: [{ id: "one", amount: 1 }],
});

const MISSIONS = [
  mission("c", "2026-12-29T00:00:00Z"),
  mission("a", "2026-12-15T00:00:00Z"),
  mission("old", "2026-10-06T00:00:00Z"),
  mission("b1", "2026-12-22T00:00:00Z"),
  mission("b2", "2026-12-22T00:00:00Z"),
  mission("next", NEXT.start),
  mission("day", null, "daily"),
];
const NOW = Date.parse("2026-12-24T10:00:00Z");

const idsOf = (weeks: { missions: Mission[] }[]) =>
  weeks.map(({ missions }) => missions.map(({ id }) => id).join("+"));

test("a week lasts until the next one, and the last one until the act ends", () => {
  const weeks = weeksOf(MISSIONS, TODAY);
  assert.deepEqual(idsOf(weeks), ["a", "b1+b2", "c"]);
  assert.equal(weeks[0].end, "2026-12-22T00:00:00Z");
  assert.equal(weeks[2].end, TODAY.end);
});

test("this week stands between those that come and those that were", () => {
  const { current, next, earlier } = weeksAround(weeksOf(MISSIONS, TODAY), NOW);
  assert.deepEqual([idsOf(current), idsOf(next), idsOf(earlier)], [["b1+b2"], ["c"], ["a"]]);
});

test("a version that does not know the act of today shows its last one", () => {
  assert.equal(lastActWith(MISSIONS, ACTS, NOW)?.id, "today");
  const known = MISSIONS.filter(({ id }) => id === "old");
  assert.equal(lastActWith(known, ACTS, NOW)?.id, "before");
  assert.equal(lastActWith([], ACTS, NOW), undefined);
});
