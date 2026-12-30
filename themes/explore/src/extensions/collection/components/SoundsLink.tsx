// The way from a thing to its sounds (extensions/sounds), of which not all have some.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url";
import type { Collectible } from "../../../lib/tft-collection";
import type { Kind } from "../state/address";
import { loadSoundLists, soundsIn } from "../state/sounds";

/** SoundsLink's props */
export interface SoundsLinkProps {
  /** "tft/latest" */
  version: string;
  kind: Kind;
  thing: Collectible;
  text: string;
}

/** the kinds that never have any */
const SILENT: Kind[] = ["emotes", "icons"];

/** has its place until it is known that there are none, so nothing beside it moves for all that have some */
export const SoundsLink: FunctionComponent<SoundsLinkProps> = ({ version, kind, thing, text }) => {
  const [answer, setAnswer] = useState<{ thing: Collectible; list?: string }>();
  const canHave = hasSoundLists(version) && !SILENT.includes(kind);

  useEffect(() => {
    if (!canHave) {
      return;
    }
    const gone = new AbortController();
    loadSoundLists(version).then((lists) => {
      if (!gone.signal.aborted) {
        setAnswer({ thing, list: soundsIn(lists, kind, thing) });
      }
    });
    return () => gone.abort();
  }, [canHave, version, kind, thing]);

  const isKnown = answer !== undefined;
  if (!canHave || (isKnown && !answer.list)) {
    return null;
  }
  return (
    <a
      class="chip"
      href={answer?.list && soundListUrl(version, answer.list)}
      style={{ visibility: isKnown ? undefined : "hidden" }}
    >
      {text}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsLink.displayName = "SoundsLink";
}
