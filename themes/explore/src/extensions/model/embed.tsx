// A character of League in a frame on somebody else's page (src/embed): ?view=model&embed=1#skin=15.
import { signal } from "@preact/signals";
import { labelOf } from "../../lib/character/clips";
import { embedPlayer } from "../../lib/embed-player";
import type { OpenEmbed } from "../../lib/embed-view";
import { createChampion } from "./state/champion";

export const open: OpenEmbed = (host) => {
  const champion = createChampion(host, host.stage);
  champion.start();
  return embedPlayer({
    t: host.t,
    player: champion,
    // its name in the visitor's language would take a file of all its skins
    name: signal(labelOf(champion.character)),
    clips: () => champion.model.value?.clips.clips ?? [],
    retry: champion.retry,
    missing: () => host.t("missing"),
  });
};
