// TFT planner worker: downloads cdragon/tft/<locale>.json (tens of MB), parses it off the main
// thread and posts back only what the planner draws: the newest set's units and traits.
export type Unit = [
  key: string,
  name: string,
  cost: number,
  traits: string[],
  icon: string,
];
/** trait name -> [icon, breakpoints (minUnits), style per breakpoint] */
export type Traits = Record<string, [string, number[], number[]]>;
export interface TD {
  set: string;
  u: Unit[];
  t: Traits;
}
export type Msg = { lm: string; d: TD } | { err: number };

interface Raw {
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

export function trim(j: Raw): TD {
  const set = String(
    Math.max(
      ...Object.keys(j.sets)
        .filter((k) => /^\d+$/.test(k))
        .map(Number),
    ),
  );
  const s = j.sets[set];
  const t: Traits = {};
  for (const x of s.traits) {
    const e = (x.effects || []).filter((e) => e.minUnits != null);
    if (e.length)
      t[x.name] = [
        x.icon,
        e.map((e) => e.minUnits as number),
        e.map((e) => e.style || 0),
      ];
  }
  const u = s.champions
    .filter(
      (c) =>
        c.cost >= 1 && c.cost <= 5 && c.traits?.length && !c.name.includes("("),
    )
    .map(
      (c): Unit => [
        c.apiName.replace(/^(?:TFT\d*|DA)_(?:\d+_)?/, ""),
        c.name,
        c.cost,
        c.traits as string[],
        c.squareIcon || c.tileIcon || "",
      ],
    )
    .sort((a, b) => a[2] - b[2] || a[1].localeCompare(b[1]));
  const seen = new Set<string>();
  for (const x of u) {
    while (seen.has(x[0])) x[0] += "_";
    seen.add(x[0]);
  }
  return { set, u, t };
}

addEventListener("message", async (e: MessageEvent<string>) => {
  let r: Response;
  try {
    r = await fetch(e.data);
  } catch {
    return postMessage({ err: 0 } satisfies Msg);
  }
  if (!r.ok) return postMessage({ err: r.status } satisfies Msg);
  try {
    const d = trim((await r.json()) as Raw);
    postMessage({ lm: r.headers.get("last-modified") || "", d } satisfies Msg);
  } catch {
    postMessage({ err: -1 } satisfies Msg);
  }
});
