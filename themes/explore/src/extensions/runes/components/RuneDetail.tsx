// The selected rune beside the tree: its name, row, short and long text, and the files it came
// from.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { smallClientPicture } from "../../../lib/game-data";
import { textFromHtml } from "../../../lib/localized";
import type { Perk } from "../state/perks";

/** RuneDetail's props */
export interface RuneDetailProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the selected rune */
  perk: Perk;
  /** its row's name, if the data has one */
  label?: string;
  /** the folder the JSON was actually read from, for the file links */
  readFrom: string;
}

/** the selected rune's name, row, texts and file links */
export const RuneDetail: FunctionComponent<RuneDetailProps> = ({
  patch,
  perk,
  label,
  readFrom: at,
}) => (
  <div class="rune-detail">
    <div class="rune-detail__header">
      <img src={smallClientPicture(patch, perk.iconPath, 160)} alt="" />
      <div>
        <b>{perk.name}</b>
        {label && <span>{label}</span>}
      </div>
    </div>
    <p class="rune-detail__short">{textFromHtml(perk.shortDesc)}</p>
    <p class="rune-detail__long">{textFromHtml(perk.longDesc)}</p>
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

if (import.meta.env.MODE === "development") {
  RuneDetail.displayName = "RuneDetail";
}
