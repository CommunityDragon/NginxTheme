// Traits and augments are signs without a background of their own.
import { augmentLook } from "../../../components/AugmentTints";
import type { Kind } from "../state/address";

/** the class of a thing's picture */
export function lookOf(kind: Kind, tier?: string | null) {
  if (kind === "augments") {
    return augmentLook(tier);
  }
  return kind === "traits" ? "is-sign" : undefined;
}
