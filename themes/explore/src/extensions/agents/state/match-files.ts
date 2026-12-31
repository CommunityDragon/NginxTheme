// The files that are no lists of things: the rules of a match, the missions, and what every version changed. The
// page of a thing waits for them, so that nothing on it moves, but it is there without them.
import { computed, effect, type ReadonlySignal } from "@preact/signals";
import { lookupKey } from "../../../lib/file-library.ts";
import type { ListPicks } from "../../../lib/list-pages.ts";
import type { ListStatus } from "../../../lib/list-state.ts";
import { inTextLanguage, loadAllChanged, NEWEST } from "../../../lib/match-numbers.ts";
import { createOneFile, type OneFile } from "../../../lib/one-file.ts";
import { askService } from "../../../lib/service.ts";
import type { Kind } from "./address.ts";
import type { Mission } from "./missions.ts";
import type { PatchNumbers, Rules, ThingHistory } from "./number-files.ts";

/** the pages that are nothing without their file; the others leave out what is missing */
const ALONE: Kind[] = ["rules", "patches", "missions"];

/** loads what the page needs that `picks` says, until the view has `ended` */
export function createMatchFiles(
  version: string,
  picks: ReadonlySignal<ListPicks<Kind>>,
  ended: AbortSignal,
) {
  const files = `/${version}/cdragon`;
  const rules = createOneFile(() => askService<Rules>(`${files}/rules.json`, ended), ended);
  const patches = createOneFile(() => loadAllChanged<PatchNumbers>(ended), ended);
  const missions = createOneFile(
    () => inTextLanguage<{ missions: Mission[] }>(`${files}/missions`, "", ended),
    ended,
  );
  const histories = new Map<string, OneFile<ThingHistory>>();

  function historyOf(place: string) {
    const [kind, id] = place.split("/");
    const file =
      histories.get(place) ??
      createOneFile(
        () => inTextLanguage<ThingHistory>(`${files}/history/${kind}`, `/${id}`, ended),
        ended,
      );
    histories.set(place, file);
    return file;
  }

  /** that of the agent or the weapon that shows */
  const history = computed(() => {
    const { kind, key } = picks.value;
    const hasOne = version === NEWEST && key !== "" && (kind === "agents" || kind === "weapons");
    return hasOne ? historyOf(`${kind}/${lookupKey(key)}`) : undefined;
  });
  const needed = computed((): OneFile<unknown>[] => {
    const { kind, key } = picks.value;
    if (kind === "patches") {
      return version === NEWEST ? [patches] : [];
    }
    if (kind === "missions" || (kind === "seasons" && key !== "")) {
      return [missions];
    }
    const isWithRules =
      kind === "rules" || kind === "numbers" || (kind === "weapons" && key !== "");
    return [isWithRules ? rules : undefined, history.value].filter((file) => file !== undefined);
  });

  function want() {
    for (const file of needed.peek()) {
      file.want();
    }
  }
  effect(() => {
    if (needed.value.length > 0) {
      want();
    }
  });

  return {
    rules: rules.content,
    patches: patches.content,
    missions: missions.content,
    history,
    /** of what the page needs */
    matchStatus: computed((): ListStatus => {
      const all = needed.value.map((file) => file.status.value);
      if (all.includes("waiting")) {
        return "waiting";
      }
      return ALONE.includes(picks.value.kind) ? (all[0] ?? "done") : "done";
    }),
    wantMatchFiles: want,
  };
}
