// The acts of VALORANT and their time (src/extensions/agents/state/seasons.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { GameEvent, Season } from "../../src/extensions/agents/state/files.ts";
import {
  actOf,
  eventsIn,
  isNow,
  isPlanned,
  yearsOf,
} from "../../src/extensions/agents/state/seasons.ts";
import { withFullNames } from "../../src/lib/valorant-seasons.ts";

type SeasonFacts = Partial<Omit<Season, "ranked">>;

const act = (id: string, start: string, end: string, rest: SeasonFacts = {}) =>
  ({
    id,
    name: id,
    title: "",
    type: "act",
    parent: null,
    ranked: { borders: [] },
    start,
    end,
    ...rest,
  }) as Season;

const ACTS = [
  act("act_5", "2026-08-19T00:00:00Z", "2026-10-14T00:00:00Z"),
  act("act_6", "2026-10-14T00:00:00Z", "2027-01-06T00:00:00Z"),
  act("next_1", "2027-01-06T00:00:00Z", "2027-03-17T00:00:00Z"),
  act("next_2", "2027-03-17T00:00:00Z", "2027-04-28T00:00:00Z"),
];
const TODAY = Date.parse("2026-12-30T12:00:00Z");

const ids = (seasons: Season[]) => seasons.map(({ id }) => id);

test("an act is called as the game does it, with its season", () => {
  const seasons = [
    { ...act("episode", "", ""), type: "episode", name: "EPISODE 8", title: "DEFIANCE" },
    { ...act("one", "", ""), name: "ACT I", parent: "episode" },
    { ...act("three", "", ""), name: "ACT III", title: "EPISODE 8 // ACT III", parent: "episode" },
    { ...act("beta", "", ""), type: "episode", name: "Closed Beta" },
  ] as Season[];
  assert.deepEqual(
    withFullNames(seasons).map(({ name }) => name),
    ["EPISODE 8 // DEFIANCE", "EPISODE 8 // ACT I", "EPISODE 8 // ACT III", "Closed Beta"],
  );
});

test("the newest act of a year stands first, and what is planned stands apart, the next one first", () => {
  const [next, now] = yearsOf(ACTS, TODAY);
  assert.deepEqual(
    [next.year, ids(next.acts), ids(next.planned)],
    [2027, [], ["next_1", "next_2"]],
  );
  assert.deepEqual([now.year, ids(now.acts), ids(now.planned)], [2026, ["act_6", "act_5"], []]);
});

test("one act is today's, up to the moment the next one starts", () => {
  const today = (at: number) => ids(ACTS.filter((one) => isNow(one, at)));
  assert.deepEqual(today(TODAY), ["act_6"]);
  assert.deepEqual(today(Date.parse("2027-01-06T00:00:00Z")), ["next_1"]);
  assert.equal(isPlanned(ACTS[2], TODAY), true);
  assert.equal(isPlanned(ACTS[1], TODAY), false);
});

test("an event belongs to the act it started in", () => {
  const event = { id: "event", start: "2026-09-24T21:00:00Z", end: "2026-10-19T21:00:00Z" };
  assert.deepEqual(eventsIn(ACTS[0], [event as GameEvent]), [event]);
  assert.deepEqual(eventsIn(ACTS[1], [event as GameEvent]), []);
  assert.equal(actOf(event, ACTS)?.id, "act_5");
});
