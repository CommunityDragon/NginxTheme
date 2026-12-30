// What the kinds of things are called. One that the game got after the page was written has the name that the files
// have for it, or else the makers' word (src/lib/words).
import type { Translate } from "../../../lib/dict.ts";
import { ownText, spelledOut, wordFor, wordIn } from "../../../lib/words.ts";
import { PARAMETERS, type ThingKind } from "./address.ts";
import type { Listed } from "./files.ts";
import { type Library, thingOf } from "./library.ts";

/** whether things of this kind have a page */
export const hasPage = (kind: string): kind is ThingKind => kind in PARAMETERS;

/** one of a kind: "Player card" */
export const kindName = (t: Translate, kind: string) =>
  wordFor(t, "a", hasPage(kind) ? PARAMETERS[kind] : kind);

/** "Battle pass" */
export const passName = (t: Translate, library: Pick<Library, "words">, type: string) =>
  wordFor(t, "a", type, wordIn(library.words.value, "type", type)?.name);

/** what the files call the role of an agent, the class of a weapon or the type of a pass */
function nameInFiles(library: Pick<Library, "words">, { kind, thing }: Listed) {
  switch (kind) {
    case "agents":
      return thing.role.name;
    case "weapons":
      return thing.class.name;
    case "passes":
      return wordIn(library.words.value, "type", thing.type)?.name;
    default:
      return undefined;
  }
}

/** the heading over the things of a list: a weapon's name, or the page's words for a role, a class, a type of pass
 *  or a kind of thing */
export function headingName(
  t: Translate,
  library: Pick<Library, "byId" | "words">,
  { id, things: [first] }: { id: string; things: (Listed | undefined)[] },
) {
  const own = thingOf(library, "weapons", id)?.name ?? ownText(t, id);
  return own ?? ((first && nameInFiles(library, first)) || spelledOut(id.replace(/^[a-z]+_/, "")));
}
