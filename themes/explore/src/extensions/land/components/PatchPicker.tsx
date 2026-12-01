// The main game's root, left: this season's patches as tiles, earlier seasons folded. League's
// alone (the main game's): a season is a major version, its year the major + 2010
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import type { Digest } from "../state/digest";
import { when } from "../state/format";
import { majorOf } from "../state/listing";
import { EarlierSeasons } from "./EarlierSeasons";
import { PatchPickerPlaceholder } from "./PatchPickerPlaceholder";
import { SpriteIcon } from "./SpriteIcon";

/** PatchPicker's props */
export interface PatchPickerProps {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  CD: CDGlobal;
}

/** the main game's root, left: this season's patches as tiles, earlier seasons folded */
export const PatchPicker: FunctionComponent<PatchPickerProps> = ({ digest, CD }) => {
  if (!digest) return <PatchPickerPlaceholder />;
  const season = majorOf(digest.p[0][0]);
  const live = digest.lv || digest.p[0][0];
  const earlier = new Map<number, [string, number][]>();
  for (const entry of digest.p)
    earlier.set(majorOf(entry[0]), [...(earlier.get(majorOf(entry[0])) || []), entry]);
  const current = earlier.get(season) || [];
  earlier.delete(season);
  return (
    <section class="homegrid__main pick" aria-labelledby="pk">
      <header>
        <h2 id="pk" class="fades-in">
          {season + 2010}
          <small>{CD.format(t("land.season"), { n: season })}</small>
        </h2>
        <a class="pick__json" href={`/json/${MAIN}/`}>
          <SpriteIcon name="json" class="i sm" />
          JSON
        </a>
      </header>
      <div class="tiles">
        {current.map(([folder, time]) => (
          <a
            class={folder === live ? "tile tile--live" : "tile"}
            href={`/${MAIN}/${folder}/`}
            key={folder}
          >
            <b class="num">{folder}</b>
            <span>{when(time, CD.lang)}</span>
          </a>
        ))}
      </div>
      {earlier.size > 0 && <EarlierSeasons seasons={earlier} CD={CD} />}
    </section>
  );
};

if (import.meta.env.MODE === "development") PatchPicker.displayName = "PatchPicker";
