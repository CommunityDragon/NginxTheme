// Traits and augments are signs without a background of their own.
import type { Kind } from "../state/address";

/** the class of a thing's picture. The files have an augment's sign in red with its glow in blue: its
 *  tier's colour comes from a filter (AugmentTints) */
export function lookOf(kind: Kind, tier?: string | null) {
  if (kind === "augments") {
    return `is-sign is-${tier ?? "silver"}`;
  }
  return kind === "traits" ? "is-sign" : undefined;
}
