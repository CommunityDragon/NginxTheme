// The mock's champion card: portrait, name and summary, the skins, the Abilities / Stats / Voice
// tabs and links to the champion's files.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { t } from "../../../core/i18n";
import { gameDataRoot, lolGameDataUrl, patchOrLatest } from "../../../lib/game-data";
import { folder } from "../state/route";
import type { Champion } from "../state/types";
import { AbilityPanel } from "./AbilityPanel";
import { PlaystylePanel } from "./PlaystylePanel";
import { SkinPicker } from "./SkinPicker";
import { VoicePanel } from "./VoicePanel";

/** ChampionCard's props */
export interface ChampionCardProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
  /** the skin id in the hash (none or unknown: the first skin) */
  skin: number;
  /** the data's language when it is not the page's (no Riot locale for the UI language) */
  lang?: string;
}

/** the champion's card: portrait, name, skins, the three tabs and its files */
export const ChampionCard: FunctionComponent<ChampionCardProps> = ({
  patch,
  champion,
  skin,
  lang,
}) => {
  const [tab, setTab] = useState("abil");
  const [ability, setAbility] = useState(1);
  // "{title}. {roles}." with the title (game data) in its own span for its lang
  const [summaryStart, summaryEnd] = t("champion.summary", {
    title: "\u0001",
    roles: capitalize(roleNames(champion.roles || [])),
  }).split("\u0001");
  const alias = champion.alias.toLowerCase();
  const body =
    tab === "stats" ? (
      <PlaystylePanel champion={champion} />
    ) : tab === "voice" ? (
      <VoicePanel patch={patch} champion={champion} />
    ) : (
      <AbilityPanel
        patch={patch}
        champion={champion}
        selected={ability}
        onSelect={setAbility}
        lang={lang}
      />
    );
  // champ and nm: lang.css sets the name's letter-spacing and line-height for its language
  return (
    <div class="champion-card champ">
      <div class="champion-card__header">
        <img src={lolGameDataUrl(patch, champion.squarePortraitPath)} alt="" />
        <div>
          <div class="champion-card__name nm" lang={lang}>
            {champion.name}
          </div>
          <div class="champion-card__summary">
            {champion.roles?.length ? (
              <>
                {summaryStart}
                <span lang={lang}>{capitalize(champion.title)}</span>
                {summaryEnd}
              </>
            ) : (
              <span lang={lang}>{capitalize(champion.title)}</span>
            )}
          </div>
        </div>
      </div>
      <SkinPicker patch={patch} champion={champion} skin={skin} lang={lang} />
      <div class="tabs champion-card__tabs" role="tablist">
        {(["abil", "stats", "voice"] as const).map((tabKey) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === tabKey}
            class={tab === tabKey ? "on" : ""}
            onClick={() => setTab(tabKey)}
          >
            {t(`champion.${tabKey}`)}
          </button>
        ))}
      </div>
      {body}
      <div class="champion-card__links">
        <a class="chip" href={`${gameDataRoot(patch)}assets/characters/${alias}/skins/`}>
          <Icon name="folder" class="sm" />
          {t("champion.skinsDir")}
        </a>
        <a class="chip" href={`${folder}${champion.id}.json`}>
          <Icon name="json" class="sm" />
          {champion.id}.json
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

/** the text with its first letter in capitals */
function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** the roles' names, joined as a list in the page's language. Roles are ids ("mage") in every
 *  locale: the names come from the UI strings */
function roleNames(roles: string[]) {
  return new Intl.ListFormat(window.CD.lang, { type: "conjunction" }).format(
    roles.map((role) => t(`champion.role.${role}`).replace(/^champion\.role\./, role)),
  );
}
