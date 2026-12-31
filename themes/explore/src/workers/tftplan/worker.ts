// TFT planner worker: downloads cdragon/tft/<locale>.json (tens of MB), parses it off the main
// thread and posts back only what the planner draws: the newest set's units and traits.
import { fetchWatched } from "../../lib/fetch-watched.ts";
import { teamKey } from "../../lib/tft-team.ts";
import { type TraitEffect, traitLevels } from "./levels.ts";
import type { PlannerData, Traits, Unit, WorkerReply, WorkerRequest } from "./protocol.ts";

/** the part of cdragon/tft/<locale>.json the planner reads */
interface RawTftJson {
  sets: Record<
    string,
    {
      champions: {
        apiName: string;
        name: string;
        cost: number;
        traits?: string[];
        squareIcon?: string;
        tileIcon?: string;
      }[];
      traits: {
        name: string;
        icon: string;
        effects?: TraitEffect[];
      }[];
    }
  >;
}

/** what the planner needs of a finished champion */
interface Finished {
  id: string;
  plannerCode?: number;
  /** in gold */
  price?: number;
}

/** what the champions of every set cost at most; the game writes more on what is none */
const HIGHEST_COST = 5;

// the newest numbered set's units (with traits, no "(" variants) and its traits; one that costs more than usual is
// a champion when the finished file has it. A key two units share gets a "_" so the hash tells them apart
function trimForPlanner(json: RawTftJson, finished: Map<string, Finished>): PlannerData {
  const set = String(
    Math.max(
      ...Object.keys(json.sets)
        .filter((setKey) => /^\d+$/.test(setKey))
        .map(Number),
    ),
  );

  const newestSet = json.sets[set];
  const traits: Traits = {};
  for (const trait of newestSet.traits) {
    const levels = traitLevels(trait.effects || []);
    if (levels.units.length) {
      traits[trait.name] = [trait.icon, levels.units, levels.styles];
    }
  }

  const units = newestSet.champions
    .filter(
      (champion) =>
        champion.cost >= 1 &&
        (champion.cost <= HIGHEST_COST || finished.has(champion.apiName)) &&
        champion.traits?.length &&
        !champion.name.includes("("),
    )
    .map(
      (champion): Unit => [
        teamKey(champion.apiName, set),
        champion.name,
        champion.cost,
        champion.traits as string[],
        champion.squareIcon || champion.tileIcon || "",
        finished.get(champion.apiName)?.plannerCode,
        finished.get(champion.apiName)?.price,
      ],
    )
    .sort((a, b) => a[2] - b[2] || a[1].localeCompare(b[1]));

  const seen = new Set<string>();
  for (const unit of units) {
    while (seen.has(unit[0])) {
      unit[0] += "_";
    }
    seen.add(unit[0]);
  }

  return { set, u: units, t: traits };
}

/** the finished champions by id; none where the version has no file with them, null when it could not
 *  be read */
async function readFinished(url: string | null): Promise<Map<string, Finished> | null> {
  if (!url) {
    return new Map();
  }
  try {
    const response = await fetchWatched(url);
    if (response.status === 404) {
      return new Map();
    }
    const { champions } = (await response.json()) as { champions: Finished[] };
    return new Map(champions.map((champion) => [champion.id, champion]));
  } catch {
    return null;
  }
}

addEventListener("message", async (e: MessageEvent<WorkerRequest>) => {
  const finishedRead = readFinished(e.data.finishedUrl);
  let response: Response;
  try {
    response = await fetchWatched(e.data.url);
  } catch {
    return postMessage({ errorStatus: 0 } satisfies WorkerReply);
  }
  if (!response.ok) {
    return postMessage({ errorStatus: response.status } satisfies WorkerReply);
  }

  try {
    const json = (await response.json()) as RawTftJson;
    const finished = await finishedRead;
    const data = trimForPlanner(json, finished || new Map());

    postMessage({
      // without that file the data counts as old after a few hours, and is read again
      lastModified: (finished && response.headers.get("last-modified")) || "",
      data,
    } satisfies WorkerReply);
  } catch {
    postMessage({ errorStatus: -1 } satisfies WorkerReply);
  }
});
