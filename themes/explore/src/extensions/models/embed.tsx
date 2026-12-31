// One model in a frame on somebody else's page (src/embed): ?view=models&model=elise19&embed=1.
import { embedPlayer } from "../../lib/embed-player";
import type { OpenEmbed } from "../../lib/embed-view";
import { createAlone } from "./state/alone";

export const open: OpenEmbed = (host) => embedPlayer({ t: host.t, ...createAlone(host) });
