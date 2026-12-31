// The numbers that have a name from the game's files, such as OnHitDamageReduction. Such a name can say the
// opposite of what a player reads, so they come after the sentences and not between them.
import type { Change } from "./files.ts";

const RAW = /^(?:value|ratio|effect)\./;

/** the raw ones apart, for a part that has sentences too; otherwise all are told alike */
export function withRawApart(changes: Change[]) {
  if (!changes.some(({ what }) => what === "text")) {
    return { told: changes, raw: [] };
  }

  const isRaw = ({ what }: Change) => RAW.test(what);
  return { told: changes.filter((change) => !isRaw(change)), raw: changes.filter(isRaw) };
}
