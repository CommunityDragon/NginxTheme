// What a champion is like, beside its numbers: where it is played and how, as the client has it.
import type { ComponentChildren, FunctionComponent } from "preact";
import { written } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { type Champion, textLang } from "../state/files";

/** Profile's props */
export interface ProfileProps {
  t: Translate;
  champion: Champion;
}

/** nothing for a patch whose files do not have it */
export const Profile: FunctionComponent<ProfileProps> = ({ t, champion }) => {
  const { positions = [], attackType, attack, damageType, tags = [], difficulty, since } = champion;
  const strengths = Object.entries(champion.strengths ?? {});
  if (!attackType && strengths.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>{t("profile")}</h3>
      <dl class="numbers-card stat-grid">
        <Fact name={t("lanes")}>
          {positions.map(({ position }) => t(`lane_${position}`)).join(", ")}
        </Fact>
        <Fact name={t("attackType")}>{attackType && t(`attack_${attackType}`)}</Fact>
        <Fact name={t("windup")}>
          {attack?.castTime && t("seconds", { n: written(attack.castTime) })}
        </Fact>
        <Fact name={t("attackMissileSpeed")}>
          {attack?.missileSpeed && written(attack.missileSpeed)}
        </Fact>
        <Fact name={t("damageType")}>{damageType && t(`damage_${damageType}`)}</Fact>
        <Fact name={t("style")} lang={textLang}>
          {tags.join(", ")}
        </Fact>
        <Fact name={t("difficulty")}>{difficulty && <Marks count={difficulty} />}</Fact>
        {STRENGTHS.map((id) => {
          const count = champion.strengths?.[id];
          return (
            <Fact key={id} name={t(`strength_${id}`)}>
              {count && <Marks count={count} />}
            </Fact>
          );
        })}
        <Fact name={t("inGameSince")}>{since}</Fact>
      </dl>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  Profile.displayName = "Profile";
}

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
