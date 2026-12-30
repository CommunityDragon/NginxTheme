// What a player has to do before the shop offers a champion, and the champions, traits and items it is about.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";
import type { Unlock } from "../state/files";
import { pictureOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";
import { SetText } from "./SetText";
import { ShopCard } from "./ShopCard";
import { lookOf } from "./signs";

/** UnlockCard's props */
export interface UnlockCardProps {
  t: Translate;
  state: SetState;
  unlock: Unlock;
}

/** the rule as the game says it; Double Up can have another one */
export const UnlockCard: FunctionComponent<UnlockCardProps> = ({ t, state, unlock }) => (
  <ShopCard title={t("unlock")} part="unlock">
    {unlock.markup ? (
      <SetText t={t} state={state} markup={unlock.markup} />
    ) : (
      <p class="numbers-card__note">{t("unlockUnknown")}</p>
    )}
    {unlock.doubleUp?.markup && (
      <div class="unlock-card__mode">
        <h4>{t("doubleUp")}</h4>
        <SetText t={t} state={state} markup={unlock.doubleUp.markup} />
      </div>
    )}
    <Needed state={state} unlock={unlock} />
  </ShopCard>
);

if (import.meta.env.MODE === "development") {
  UnlockCard.displayName = "UnlockCard";
}

const KINDS = ["champions", "traits", "items"] as const;

/** links to what the rule names, each once */
function Needed({ state, unlock }: Omit<UnlockCardProps, "t">) {
  const needed = KINDS.flatMap((kind) => {
    const keys = new Set(unlock.conditions?.flatMap((condition) => condition[kind] ?? []));
    return [...keys].flatMap((key) => {
      const thing = state.byKey[kind].value.get(key);
      return thing ? { kind, thing } : [];
    });
  });
  if (needed.length === 0) {
    return null;
  }

  return (
    <div class="unlock-card__needed">
      {needed.map(({ kind, thing }) => (
        <PageLink key={thing.key} state={state} to={{ kind, key: thing.key }} class="chip">
          <img
            src={pictureOf(state.version, thing.icon)}
            alt=""
            width={24}
            height={24}
            class={lookOf(kind)}
            style={"cost" in thing ? { borderColor: COST_COLORS[thing.cost] } : undefined}
          />
          <span lang={state.textLang}>{thing.name}</span>
        </PageLink>
      ))}
    </div>
  );
}
