// The way from a thing to its sounds (extensions/sounds), of which not all have some.
import type { FunctionComponent } from "preact";
import { type ListedSounds, useSoundLists } from "../lib/sound-lists";

/** SoundsLink's props */
export interface SoundsLinkProps {
  /** "tft/latest" */
  version: string;
  /** the page of its sounds, undefined for a thing without any; not given before the thing is known */
  find?: (lists: ListedSounds[]) => string | undefined;
  text: string;
}

/** has its place until it is known that there are none, so nothing beside it moves for all that have some */
export const SoundsLink: FunctionComponent<SoundsLinkProps> = ({ version, find, text }) => {
  const lists = useSoundLists(version);
  const isKnown = lists !== undefined && find !== undefined;
  const url = isKnown ? find(lists) : undefined;
  if (isKnown && !url) {
    return null;
  }
  return (
    <a class="chip" href={url} style={{ visibility: url ? undefined : "hidden" }}>
      {text}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsLink.displayName = "SoundsLink";
}
