// What a champion is like, beside its numbers: where it is played and how, as the client has it, and its size.
import type { ComponentChildren, FunctionComponent } from "preact";
import { written } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { inOrder, wordFor } from "../../../lib/words";
import { type Champion, textLang } from "../state/files";
import { statName } from "../state/names";

/** Profile's props */
export interface ProfileProps {
  t: Translate;
  champion: Champion;
}

/** nothing for a patch whose files do not have it */
export const Profile: FunctionComponent<ProfileProps> = ({ t, champion }) => {
  const { positions = [], attackType, attack, damageType, tags = [], difficulty, since } = champion;
  const { strengths = {}, stats } = champion;
  const strong = inOrder(STRENGTHS, Object.keys(strengths));
  if (!attackType && strong.length === 0) {
    return null;
  }

  return (
    <section class="numbers-group">
      <h3>{t("profile")}</h3>
      <dl class="numbers-card stat-grid">
        <Fact name={t("lanes")}>
          {nameList(positions.map(({ position }) => wordFor(t, "lane", position)))}
        </Fact>
        <Fact name={t("attackType")}>{attackType && wordFor(t, "attack", attackType)}</Fact>
        <Fact name={t("windup")}>
          {attack?.castTime && t("seconds", { n: written(attack.castTime) })}
        </Fact>
        <Fact name={t("attackMissileSpeed")}>
          {attack?.missileSpeed && written(attack.missileSpeed)}
        </Fact>
        <Fact name={t("damageType")}>{damageType && wordFor(t, "damage", damageType)}</Fact>
        <Fact name={t("style")} lang={textLang}>
          {nameList(tags)}
        </Fact>
        <Fact name={t("difficulty")}>{difficulty && <Marks count={difficulty} />}</Fact>
        {strong.map((id) => (
          <Fact key={id} name={wordFor(t, "strength", id)}>
            {strengths[id] && <Marks count={strengths[id]} />}
          </Fact>
        ))}
        {Object.keys(stats)
          .filter((id) => SIZE.test(id))
          .map((id) => (
            <Fact key={id} name={statName(id, t)}>
              {written(stats[id])}
            </Fact>
          ))}
        <Fact name={t("inGameSince")}>{since}</Fact>
      </dl>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  Profile.displayName = "Profile";
}

/** how big it is on the map, and from how far it attacks by itself: the panel of stats has none of them */
const SIZE = /(?:Radius|Height|^acquisitionRange)$/;

const STRENGTHS = ["damage", "durability", "crowdControl", "mobility", "utility"];

/** Fact's props */
interface FactProps {
  name: string;
  /** of the value, when it is not in the page's language */
  lang?: string;
  children?: ComponentChildren;
}

/** a cell, unless there is nothing to say */
const Fact = ({ name, lang, children }: FactProps) =>
  children ? (
    <div class="stat-grid__cell">
      <dt>{name}</dt>
      <dd lang={lang}>{children}</dd>
    </div>
  ) : null;

const MOST = 3;

/** one to three, as the client shows them */
const Marks = ({ count }: { count: number }) => (
  <span class="numbers-marks" role="img" aria-label={`${count} / ${MOST}`}>
    {Array.from({ length: MOST }, (_, index) => (
      <i key={index} class={index < count ? "is-on" : undefined} />
    ))}
  </span>
);
