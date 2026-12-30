// The search by id: a uuid in the filter finds what it belongs to, whatever list shows (lib/valorant-ids).
import { computed, effect, type ReadonlySignal, signal } from "@preact/signals";
import { partOf } from "../../../lib/list-address.ts";
import {
  type IdOwner,
  nameWithId,
  ownerOfId,
  partWithId,
  thingWithId,
  uuidIn,
} from "../../../lib/valorant-ids.ts";
import type { Listed } from "./files.ts";
import { type Library, thingOf } from "./library.ts";

/** what is known about the id in the filter */
export type IdResult =
  | { status: "waiting" | "none" | "failed" }
  | { status: "found"; listed: Listed; part?: string }
  /** a mission, or something else that has no page */
  | { status: "other"; name: string };

interface Answer {
  uuid: string;
  /** none when the version does not have the id */
  owner?: IdOwner;
  isFailed?: boolean;
}

/** what the answer leads to; its file has to be there too */
function resultOf(library: Library, { owner, isFailed }: Answer): IdResult {
  if (isFailed || !owner) {
    return { status: isFailed ? "failed" : "none" };
  }
  const found = thingWithId(owner);
  if (!found) {
    return { status: "other", name: nameWithId(owner) };
  }

  const { kind, id } = found;
  const thing = thingOf(library, kind, id);
  if (!thing) {
    const isKnown = library.loaded.value.has(kind) || !library.has(kind);
    return { status: isKnown ? "none" : "waiting" };
  }
  const part = partWithId(owner);
  return {
    status: "found",
    listed: { kind, thing } as Listed,
    part: part && partOf(part.name, part.id),
  };
}

/** follows the text of the filter until the view has `ended` */
export function createIdSearch(library: Library, ended: AbortSignal) {
  const uuid = signal<string | undefined>(undefined);
  const answer = signal<Answer | undefined>(undefined);

  async function find(asked: string) {
    const isAsked = () => !ended.aborted && uuid.peek() === asked;
    try {
      const owner = await ownerOfId(library.version, asked);
      const kind = owner && thingWithId(owner)?.kind;
      if (isAsked()) {
        answer.value = { uuid: asked, owner };
      }
      await (kind && library.has(kind) && library.want(kind));
    } catch {
      if (isAsked()) {
        answer.value = { uuid: asked, isFailed: true };
      }
    }
  }

  const again = () => {
    answer.value = undefined;
    find(uuid.peek() ?? "");
  };

  /** undefined for any other text */
  const result = computed((): IdResult | undefined => {
    if (uuid.value === undefined) {
      return undefined;
    }
    const isAnswered = answer.value?.uuid === uuid.value;
    return isAnswered && answer.value ? resultOf(library, answer.value) : { status: "waiting" };
  });

  return {
    result,
    again,
    follow: (text: ReadonlySignal<string>) =>
      effect(() => {
        const asked = uuidIn(text.value);
        uuid.value = asked;
        if (asked) {
          find(asked);
        }
      }),
  };
}
