// The selected rune beside the tree: its name, row, short and long text, and the files it came from.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../../components/icon";
import { lgd } from "../../../../lib/game-data";
import { txt } from "../../../../lib/localized";
import type { Perk } from "../../state/perks";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the selected rune */
  perk: Perk;
  /** its row's name, if the data has one */
  label?: string;
  /** the folder the JSON was actually read from, for the file links */
  at: string;
}

export const RuneDetail: FunctionComponent<Props> = ({ patch, perk, label, at }) => (
  <div class="rune-detail">
    <div class="rune-detail__header">
      <img src={lgd(patch, perk.iconPath)} alt="" />
      <div>
        <b>{perk.name}</b>
        {label && <span>{label}</span>}
      </div>
    </div>
    <p class="rune-detail__short">{txt(perk.shortDesc)}</p>
    <p class="rune-detail__long">{txt(perk.longDesc)}</p>
    <div class="rune-detail__links">
      <a class="chip" href={`${at}perks.json`}>
        <Icon name="json" class="sm" />
        perks.json
      </a>
      <a class="chip" href={`${at}perkstyles.json`}>
        <Icon name="json" class="sm" />
        perkstyles.json
      </a>
    </div>
  </div>
);

if (import.meta.env.MODE === "development") RuneDetail.displayName = "RuneDetail";
