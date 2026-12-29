// TFT planner worker: downloads cdragon/tft/<locale>.json (tens of MB), parses it off the main
// thread and posts back only what the planner draws: the newest set's units and traits.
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

// the newest numbered set's units (costs 1-5 with traits, no "(" variants) and its traits;
// a key two units share gets a "_" so the hash tells them apart
function trimForPlanner(json: RawTftJson, codes: Map<string, number>): PlannerData {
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
        champion.cost <= 5 &&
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
        codes.get(champion.apiName),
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

/** each champion's number in the game's team codes; none where the version has no file with them,
 *  null when it could not be read */
async function readCodes(url: string | null): Promise<Map<string, number> | null> {
  if (!url) {
    return new Map();
  }
  try {
    const response = await fetch(url);
    if (response.status === 404) {
      return new Map();
    }
    const { champions } = (await response.json()) as {
      champions: { id: string; plannerCode?: number }[];
    };
    return new Map(champions.map(({ id, plannerCode }) => [id, plannerCode || 0]));
  } catch {
    return null;
  }
}

addEventListener("message", async (e: MessageEvent<WorkerRequest>) => {
  const codesRead = readCodes(e.data.codesUrl);
  let response: Response;
  try {
    response = await fetch(e.data.url);
  } catch {
    return postMessage({ errorStatus: 0 } satisfies WorkerReply);
  }
  if (!response.ok) {
    return postMessage({ errorStatus: response.status } satisfies WorkerReply);
  }

  try {
    const json = (await response.json()) as RawTftJson;
    const codes = await codesRead;
    const data = trimForPlanner(json, codes || new Map());

    postMessage({
      // without its codes the data counts as old after a few hours, and is read again
      lastModified: (codes && response.headers.get("last-modified")) || "",
      data,
    } satisfies WorkerReply);
  } catch {
    postMessage({ errorStatus: -1 } satisfies WorkerReply);
  }
});
