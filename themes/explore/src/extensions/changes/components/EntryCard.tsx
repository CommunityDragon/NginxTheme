// One champion or item with everything that changed on it, ability by ability.
import type { FunctionComponent } from "preact";
import { ChangedParts } from "../../../components/ChangedParts";
import { InnerLink } from "../../../components/InnerLink";
import type { Part } from "../../../lib/changes/files";
import { modeName } from "../../../lib/changes/names";
import { signClass } from "../../../lib/changes/signs";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";

/** EntryCard's props */
export interface EntryCardProps {
  t: Translate;
  /** the folder its pictures are in: "lol/16.24" */
  folder: string;
  /** none for a group's only card, which would say the same as the group */
  name?: string;
  /** the page with its numbers, if it has one */
  page?: string;
  picture?: string;
  /** the mode it is a copy for, or the ones it is in */
  modes?: string[];
  /** the way to its history */
  history?: { href: string; onPick: () => void };
  parts: Part[];
}

/** a picture and a name over the parts */
export const EntryCard: FunctionComponent<EntryCardProps> = (props) => {
  const { t, folder, name, page, picture, modes = [], history, parts } = props;
  return (
    <article class="changes-card changes-entry">
      {name && (
        <header class="changes-entry__header">
          {picture && (
            <img
              class={signClass(picture)}
              src={smallPicture(`/${folder}/${picture}`, 80)}
              alt=""
              loading="lazy"
            />
          )}
          <h4>{page ? <a href={page}>{name}</a> : name}</h4>
          {modes.map((mode) => (
            <span key={mode} class="change__mode">
              {modeName(mode, t)}
            </span>
          ))}
          {history && (
            <InnerLink {...history} class="text-link">
              {t("allPatches")}
            </InnerLink>
          )}
        </header>
      )}
      <ChangedParts t={t} folder={folder} parts={parts} />
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  EntryCard.displayName = "EntryCard";
}
