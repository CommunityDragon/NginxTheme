// A weapon skin: its colours, its levels, and the other skins of its theme.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import type { Listed, ListedSkin, Skin } from "../state/files";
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
  /** as the list has it */
  skin: ListedSkin;
  /** everything about it, when it is there */
  whole?: Skin;
}

/** the name and the picture stand at once, and what is below them comes in one piece. Without pictures the colours are
 *  names */
export const SkinPage: FunctionComponent<SkinPageProps> = ({ t, state, skin, whole }) => {
  const listed: Listed = { kind: "skins", thing: skin };
  const weapon = thingOf(state, "weapons", skin.weapon);

  return (
    <>
      <PageHeader t={t} state={state}>
        {weapon && <OwnerLink state={state} kind="weapons" thing={weapon} />}
        <OwnerLink state={state} of={listed} isNext />
        {skin.levels.length > 1 && ` · ${t("levels")}: ${skin.levels.length}`}
      </PageHeader>
      {state.hasPictures && (
        <SkinStage
          key={skin.id}
          t={t}
          state={state}
          skin={whole ?? skin}
          isWhole={whole !== undefined}
        />
      )}
      {whole ? <Rest t={t} state={state} skin={whole} /> : <div class="page-rest" aria-busy />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinPage.displayName = "SkinPage";
}

interface SkinPartProps {
  t: Translate;
  state: AgentsState;
  skin: Skin;
}

function Rest({ t, state, skin }: SkinPartProps) {
  const listed: Listed = { kind: "skins", thing: skin };
  const theme = state.owners.value.themeOf(listed);
  return (
    <>
      {!state.hasPictures && <ColourNames t={t} state={state} skin={skin} />}
      <SkinLevels t={t} state={state} skin={skin} />
      <FromPass t={t} state={state} listed={listed} />
      {theme && <SkinLine state={state} theme={theme} without={skin.id} />}
    </>
  );
}

function ColourNames({ t, state, skin: { colours } }: SkinPartProps) {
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
