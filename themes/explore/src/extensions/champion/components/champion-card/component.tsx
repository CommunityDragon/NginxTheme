// The mock's champion card: portrait, name and summary, the skins, the Abilities / Stats / Voice
// tabs and links to the champion's files.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../../components/icon";
import { t } from "../../../../core/i18n";
import { gameDataRoot, lolGameDataUrl, patchOrLatest } from "../../../../lib/game-data";
import { capitalize, roleNames } from "../../state/roles";
import { folder } from "../../state/route";
import type { Champion } from "../../state/types";
import { AbilityPanel } from "../ability-panel";
import { PlaystylePanel } from "../playstyle-panel";
import { SkinPicker } from "../skin-picker";
import { VoicePanel } from "../voice-panel";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
  /** the skin id in the hash (none or unknown: the first skin) */
  skin: number;
  /** the data's language when it is not the page's (no Riot locale for the UI language) */
  lang?: string;
}

export const ChampionCard: FunctionComponent<Props> = ({ patch, champion: c, skin, lang }) => {
  const [tab, setTab] = useState("abil");
  const [ab, setAb] = useState(1);
  // "{title}. {roles}." with the title (game data) in its own span for its lang
  const [s0, s1] = t("champion.summary", {
    title: "\u0001",
    roles: capitalize(roleNames(c.roles || [])),
  }).split("\u0001");
  const alias = c.alias.toLowerCase();
  const body =
    tab === "stats" ? (
      <PlaystylePanel champion={c} />
    ) : tab === "voice" ? (
      <VoicePanel patch={patch} champion={c} />
    ) : (
      <AbilityPanel patch={patch} champion={c} selected={ab} onSelect={setAb} lang={lang} />
    );
  // champ and nm: lang.css sets the name's letter-spacing and line-height for its language
  return (
    <div class="champion-card champ">
      <div class="champion-card__header">
        <img src={lolGameDataUrl(patch, c.squarePortraitPath)} alt="" />
        <div>
          <div class="champion-card__name nm" lang={lang}>
            {c.name}
          </div>
          <div class="champion-card__summary">
            {c.roles?.length ? (
              <>
                {s0}
                <span lang={lang}>{capitalize(c.title)}</span>
                {s1}
              </>
            ) : (
              <span lang={lang}>{capitalize(c.title)}</span>
            )}
          </div>
        </div>
      </div>
      <SkinPicker patch={patch} champion={c} skin={skin} lang={lang} />
      <div class="tabs champion-card__tabs" role="tablist">
        {(["abil", "stats", "voice"] as const).map((k) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === k}
            class={tab === k ? "on" : ""}
            onClick={() => setTab(k)}
          >
            {t(`champion.${k}`)}
          </button>
        ))}
      </div>
      {body}
      <div class="champion-card__links">
        <a class="chip" href={`${gameDataRoot(patch)}assets/characters/${alias}/skins/`}>
          <Icon name="folder" class="sm" />
          {t("champion.skinsDir")}
        </a>
        <a class="chip" href={`${folder}${c.id}.json`}>
          <Icon name="json" class="sm" />
          {c.id}.json
        </a>
        <a
          class="chip"
          href={`/${patchOrLatest(patch)}/game/data/characters/${alias}/?bin=${alias}.bin`}
        >
          <Icon name="bin" class="sm" />
          {alias}.bin
        </a>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") ChampionCard.displayName = "ChampionCard";
