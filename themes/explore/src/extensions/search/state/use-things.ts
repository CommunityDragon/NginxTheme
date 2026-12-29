// The hook that finds champions, abilities, items, runes and augments by name: it reads the server's
// list of names and makes the rows that stand above the files.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { langAttributeOf, riotLocale } from "../../../lib/localized";
import { abilityId, championNumbersUrl, hasNumbers } from "../../../lib/numbers-url";
import { askService } from "../../../lib/service";
import type { Translate } from "./strings";
import { type Match, type Names, readNames, type Thing, thingsFor } from "./things";
import type { Row } from "./types";

/** the lists read so far, by patch: the palette opens with them */
const lists = new Map<string, Names>();

const locale = () => riotLocale() || "en_us";

async function loadNames(patch: string, signal: AbortSignal) {
  const url = `/${patch}/cdragon/names/${locale()}.json`;
  const names = readNames((await askService<{ names: Thing[] }>(url, signal)).names);
  lists.set(patch, names);
  return names;
}

/** what the things are found with */
interface Asked {
  patch: string;
  /** the field's text; "" while only a folder is searched */
  text: string;
  /** files that answer the text are on screen */
  hasFiles: boolean;
}

/** The rows of the things that fit. A list of names that arrives when files are on screen already is
 *  used from the next letter on, so that nothing moves under the pointer. */
export function useThings({ patch, text, hasFiles }: Asked, translate: Translate): Row[] {
  const [names, setNames] = useState(() => lists.get(patch));
  const used = useRef({ text, names });

  useEffect(() => {
    setNames(lists.get(patch));
    if (lists.has(patch) || !hasNumbers(patch)) {
      return;
    }
    const closed = new AbortController();
    // without the names the search still finds files
    loadNames(patch, closed.signal).then(setNames, () => undefined);
    return () => closed.abort();
  }, [patch]);

  if (used.current.text !== text || !hasFiles) {
    used.current = { text, names };
  }
  const inUse = used.current.names;
  const matches = useMemo(() => (inUse ? thingsFor(inUse, text) : []), [inUse, text]);
  return matches.map((match) => rowOf(patch, match, translate));
}

function rowOf(patch: string, { thing, name }: Match, translate: Translate): Row {
  const url = urlOf(patch, thing);
  return {
    key: `t${url}/${thing.name}`,
    url,
    view: url,
    icon: "page",
    picture: thing.icon && `/${patch}/${thing.icon}`,
    name,
    folder: aboutOf(thing, translate),
    lang: langAttributeOf(locale()),
    isPage: true,
  };
}

/** its own page; an ability is on its champion's */
function urlOf(patch: string, { kind, key, slot }: Thing) {
  if (kind === "champion") {
    return championNumbersUrl(patch, key);
  }
  if (kind === "ability") {
    return `${championNumbersUrl(patch, key)}#${abilityId(slot ?? "")}`;
  }
  return `/${patch}/?view=numbers&${kind}=${key}`;
}

/** the line under its name */
function aboutOf({ kind, slot, about = "" }: Thing, translate: Translate) {
  if (kind === "champion") {
    return about;
  }
  if (kind === "ability") {
    return `${about} · ${slot === "P" ? translate("palette.passive") : slot}`;
  }
  const label = translate(`palette.${kind}`);
  return about ? `${label} · ${about}` : label;
}
