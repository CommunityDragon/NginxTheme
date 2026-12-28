// TFT planner worker: downloads cdragon/tft/<locale>.json (tens of MB), parses it off the main
// thread and posts back only what the planner draws: the newest set's units and traits.
import type { PlannerData, Traits, Unit, WorkerReply } from "./protocol.ts";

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
        effects?: { minUnits?: number | null; style?: number }[];
      }[];
    }
  >;
}

// the newest numbered set's units (costs 1-5 with traits, no "(" variants) and its traits;
// a key two units share gets a "_" so the hash tells them apart
function trimForPlanner(json: RawTftJson): PlannerData {
  const set = String(
    Math.max(
      ...Object.keys(json.sets)
        .filter((setKey) => /^\d+$/.test(setKey))
        .map(Number),
    ),
  );

  const newestSet = json.sets[set];
  // "TFT18_Ornn", "DA_18_Ornn" and "DA_Ornn19" are all "Ornn"
  const aroundName = new RegExp(`^(?:TFT\\d*|DA)_(?:\\d+_)?|${set}$`, "g");
  const traits: Traits = {};
  for (const trait of newestSet.traits) {
    const effects = (trait.effects || []).filter(
      (effect) => effect.minUnits !== undefined && effect.minUnits !== null,
    );
    if (effects.length) {
      traits[trait.name] = [
        trait.icon,
        effects.map((effect) => effect.minUnits as number),
        effects.map((effect) => effect.style || 0),
      ];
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
        champion.apiName.replace(aroundName, ""),
        champion.name,
        champion.cost,
        champion.traits as string[],
        champion.squareIcon || champion.tileIcon || "",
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

addEventListener("message", async (e: MessageEvent<string>) => {
  let response: Response;
  try {
    response = await fetch(e.data);
  } catch {
    return postMessage({ errorStatus: 0 } satisfies WorkerReply);
  }
  if (!response.ok) {
    return postMessage({ errorStatus: response.status } satisfies WorkerReply);
  }
  try {
    const data = trimForPlanner((await response.json()) as RawTftJson);
    postMessage({
      lastModified: response.headers.get("last-modified") || "",
      data,
    } satisfies WorkerReply);
  } catch {
    postMessage({ errorStatus: -1 } satisfies WorkerReply);
  }
});
