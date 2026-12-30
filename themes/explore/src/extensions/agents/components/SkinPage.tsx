// A weapon skin: its colours, its levels, and the other skins of its theme.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import type { Listed, Skin } from "../state/files";
import { langOf, thingOf } from "../state/library";
import { FromPass } from "./FromPass";
import { OwnerLink } from "./OwnerLink";
import { PageHeader } from "./PageHeader";
import { SkinLevels } from "./SkinLevels";
import { SkinLine } from "./SkinLine";
import { SkinStage } from "./SkinStage";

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
      <FromPass t={t} state={state} listed={listed} />
      {theme && <SkinLine state={state} theme={theme} without={skin} />}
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
