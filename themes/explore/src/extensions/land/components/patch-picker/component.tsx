// The main game's root, left: this season's patches as tiles, earlier seasons folded. League's
// alone (the main game's): a season is a major version, its year the major + 2010
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import type { Digest } from "../../state/digest";
import { major, when } from "../../state/util";
import { EarlierSeasons } from "../earlier-seasons";
import { PatchPickerPlaceholder } from "../patch-picker-placeholder";
import { SpriteIcon } from "../sprite-icon";

export interface Props {
  /** missing before a first digest: placeholders */
  digest?: Digest;
  CD: CDGlobal;
}

export const PatchPicker: FunctionComponent<Props> = ({ digest: g, CD }) => {
  if (!g) return <PatchPickerPlaceholder />;
  const cur = major(g.p[0][0]);
  const live = g.lv || g.p[0][0];
  const by = new Map<number, [string, number][]>();
  for (const e of g.p) by.set(major(e[0]), [...(by.get(major(e[0])) || []), e]);
  const now = by.get(cur) || [];
  by.delete(cur);
  return (
    <section class="homegrid__main pick" aria-labelledby="pk">
      <header>
        <h2 id="pk" class="in">
          {cur + 2010}
          <small>{CD.format(t("land.season"), { n: cur })}</small>
        </h2>
        <a class="pick__json" href={`/json/${MAIN}/`}>
          <SpriteIcon name="json" class="i sm" />
          JSON
        </a>
      </header>
      <div class="tiles">
        {now.map(([v, ts]) => (
          <a class={v === live ? "tile tile--live" : "tile"} href={`/${MAIN}/${v}/`} key={v}>
            <b class="num">{v}</b>
            <span>{when(ts, CD.lang)}</span>
          </a>
        ))}
      </div>
      {by.size > 0 && <EarlierSeasons seasons={by} CD={CD} />}
    </section>
  );
};

if (import.meta.env.MODE === "development") PatchPicker.displayName = "PatchPicker";
