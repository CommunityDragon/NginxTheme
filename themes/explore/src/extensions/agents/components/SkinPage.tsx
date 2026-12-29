// A weapon skin: its colours, its levels, and the other skins of its theme.
import type { FunctionComponent } from "preact";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import type { Listed, Skin } from "../state/files";
import { langOf, thingOf } from "../state/library";
import { OwnerLink } from "./OwnerLink";
import { PageHeader } from "./PageHeader";
import { SkinLevels } from "./SkinLevels";
import { SkinStage } from "./SkinStage";
import { layoutOf } from "./things";

/** SkinPage's props */
export interface SkinPageProps {
  t: Translate;
  state: AgentsState;
  skin: Skin;
}

/** without pictures the colours are names */
export const SkinPage: FunctionComponent<SkinPageProps> = ({ t, state, skin }) => {
  const listed: Listed = { kind: "skins", thing: skin };
  const weapon = thingOf(state, "weapons", skin.weapon);
  const theme = state.owners.value.themeOf(listed);
  const others = state.lists.skins.value
    .filter((one) => theme && one.theme === theme.id && one !== skin)
    .map((thing): Listed => ({ kind: "skins", thing }));

  return (
    <>
      <PageHeader t={t} state={state}>
        {weapon && <OwnerLink state={state} kind="weapons" thing={weapon} />}
        <OwnerLink state={state} of={listed} isNext />
        {skin.levels.length > 1 && ` · ${t("levels")}: ${skin.levels.length}`}
      </PageHeader>
      {state.hasPictures ? (
        <SkinStage key={skin.id} t={t} state={state} skin={skin} />
      ) : (
        <ColourNames t={t} state={state} skin={skin} />
      )}
      <SkinLevels t={t} state={state} skin={skin} />
      {theme && (
        <TileShelf
          state={state}
          title={theme.name}
          lang={langOf(state, theme.name)}
          to={{ kind: "themes", key: theme.id }}
          things={others}
          layout={layoutOf(state, "skins", { isOwnerKnown: true })}
        />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinPage.displayName = "SkinPage";
}

function ColourNames({ t, state, skin: { colours } }: SkinPageProps) {
  const others = colours.filter(({ colour }) => colour !== "");
  return others.length > 0 ? (
    <section class="numbers-group">
      <h3>{t("colours")}</h3>
      <ul class="colour-names">
        {others.map(({ id, colour }) => (
          <li key={id} lang={langOf(state, colour)}>
            {colour}
          </li>
        ))}
      </ul>
    </section>
  ) : null;
}
