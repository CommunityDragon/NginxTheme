// Something of VALORANT, 2XKO or Runeterra that changed, with everything that did, ability by ability.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { addressOf } from "../state/address";
import type { Entry } from "../state/files";
import { nameLang, nameOf } from "../state/names";
import { pageOf, pictureOf, signClass } from "../state/other-games";
import { placeOf } from "../state/thing";
import { PartList } from "./EntryCard";

/** ThingEntry's props */
export interface ThingEntryProps {
  t: Translate;
  /** the folder of its version: "lor/7.11.16" */
  folder: string;
  kind: string;
  entry: Entry;
}

/** a picture, a name that leads to its page, and whose it is, over the parts */
export const ThingEntry: FunctionComponent<ThingEntryProps> = ({ t, folder, kind, entry }) => {
  const picture = pictureOf(folder, entry);
  const page = pageOf(folder, kind, entry.key);
  const name = nameOf(entry.name) || t("unnamed");
  const lang = nameLang(entry.name);

  return (
    <article class="changes-card changes-entry">
      <header class="changes-entry__header">
        {picture && (
          <img
            class={signClass(entry.picture)}
            src={smallPicture(picture, 80)}
            alt=""
            loading="lazy"
          />
        )}
        <h4 lang={lang}>{page ? <a href={page}>{name}</a> : name}</h4>
        {entry.about && (
          <span class="changes-entry__about" lang={nameLang(entry.about)}>
            {nameOf(entry.about)}
          </span>
        )}
        <a class="text-link" href={addressOf({ thing: placeOf(kind, entry) })}>
          {t("allPatches")}
        </a>
      </header>
      <PartList t={t} folder={folder} parts={entry.parts} />
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  ThingEntry.displayName = "ThingEntry";
}
