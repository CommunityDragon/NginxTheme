// The mock's champion card: portrait, name and summary, the skins, the Abilities / Stats / Voice
// tabs and links to the champion's files.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../../api";
import { Icon } from "../../../components/Icon";
import {
  gameDataRoot,
  lolGameDataUrl,
  patchOrLatest,
  smallClientPicture,
} from "../../../lib/game-data";
import { ownText, spelledOut } from "../../../lib/words";
import type { Champion } from "../state/types";
import { AbilityPanel } from "./AbilityPanel";
import { PlaystylePanel } from "./PlaystylePanel";
import { SkinPicker } from "./SkinPicker";
import { SplashArt } from "./SplashArt";
import { VoicePanel } from "./VoicePanel";

/** ChampionCard's props */
export interface ChampionCardProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the folder of the champions' files */
  folder: string;
  /** the champion shown */
  champion: Champion;
  /** the skin id in the address (none or unknown: the first skin) */
  skin: number;
  onPickSkin: (skin: number) => void;
  /** the data's language when it is not the page's (no Riot locale for the UI language) */
  lang?: string;
}

/** the champion's card: portrait, name, skins, the three tabs and its files */
export const ChampionCard: FunctionComponent<ChampionCardProps> = ({
  patch,
  folder,
  champion,
  skin,
  onPickSkin,
  lang,
}) => {
  const { splashPath } = champion.skins.find(({ id }) => id === skin) ?? champion.skins[0] ?? {};
  const [tab, setTab] = useState<Tab>("abil");
  const [ability, setAbility] = useState(1);
  // champ and nm: lang.css sets the name's letter-spacing and line-height for its language
  return (
    <div class="champion-card champ">
      <SplashArt src={lolGameDataUrl(patch, splashPath)} />
      <CardHeader patch={patch} champion={champion} lang={lang} />
      <SkinPicker
        patch={patch}
        champion={champion}
        skin={skin}
        onPickSkin={onPickSkin}
        lang={lang}
      />
      <CardTabs tab={tab} onTab={setTab} />
      <TabPanel
        tab={tab}
        patch={patch}
        champion={champion}
        skin={skin}
        ability={ability}
        onAbility={setAbility}
        lang={lang}
      />
      <CardLinks patch={patch} folder={folder} champion={champion} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionCard.displayName = "ChampionCard";
}

/** the card's tabs */
type Tab = "abil" | "stats" | "voice";

/** the card's tabs, in order */
const TABS: Tab[] = ["abil", "stats", "voice"];

/** the champion's portrait, name and summary */
function CardHeader({
  patch,
  champion,
  lang,
}: Pick<ChampionCardProps, "patch" | "champion" | "lang">) {
  // "{title}. {roles}." with the title (game data) in its own span for its lang
  const [summaryStart, summaryEnd] = t("champion.summary", {
    title: "\u0001",
    roles: capitalize(roleNames(champion.roles || [])),
  }).split("\u0001");
  return (
    <div class="champion-card__header">
      <img src={smallClientPicture(patch, champion.squarePortraitPath, 160)} alt="" />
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
  );
}

/** the text with its first letter in capitals */
function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** the roles' names, joined as a list in the page's language. Roles are ids ("mage") in every
 *  locale: the names come from the UI strings */
function roleNames(roles: string[]) {
  return new Intl.ListFormat(window.CD.lang, { type: "conjunction" }).format(
    roles.map((role) => ownText(t, `champion.role.${role}`) ?? spelledOut(role).toLowerCase()),
  );
}

/** the Abilities / Stats / Voice tab buttons */
function CardTabs({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  return (
    <div class="tabs champion-card__tabs" role="tablist">
      {TABS.map((tabKey) => (
        <button
          type="button"
          role="tab"
          aria-selected={tab === tabKey}
          class={tab === tabKey ? "on" : ""}
          onClick={() => onTab(tabKey)}
        >
          {t(`champion.${tabKey}`)}
        </button>
      ))}
    </div>
  );
}

/** TabPanel's props */
interface TabPanelProps {
  tab: Tab;
  patch: string;
  champion: Champion;
  /** the skin id in the hash */
  skin: number;
  /** the ability picked on the Abilities tab */
  ability: number;
  onAbility: (ability: number) => void;
  lang?: string;
}

/** the open tab's panel */
function TabPanel({ tab, patch, champion, skin, ability, onAbility, lang }: TabPanelProps) {
  if (tab === "stats") {
    return <PlaystylePanel champion={champion} />;
  }
  if (tab === "voice") {
    return <VoicePanel patch={patch} champion={champion} skin={skin} />;
  }
  return (
    <AbilityPanel
      patch={patch}
      champion={champion}
      selected={ability}
      onSelect={onAbility}
      lang={lang}
    />
  );
}

/** chips to the champion's skins folder, its <id>.json and its .bin */
function CardLinks({
  patch,
  folder,
  champion,
}: Pick<ChampionCardProps, "patch" | "folder" | "champion">) {
  const alias = champion.alias.toLowerCase();
  return (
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
  );
}
