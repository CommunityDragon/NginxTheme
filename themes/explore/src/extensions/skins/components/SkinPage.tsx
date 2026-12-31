// A skin: its splash art, what it has of its own, its chromas, what it can do and its pictures, then the other skins of
// its line and of its champion.
import type { FunctionComponent } from "preact";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import type { ListedSkin, Skin } from "../state/files";
import { langOf, thingOf } from "../state/library";
import { skinsOf, skinsOfLine } from "../state/lists";
import type { SkinsState } from "../state/skins";
import { ChromaStage } from "./ChromaStage";
import { Downloads } from "./Downloads";
import { PageHeader } from "./PageHeader";
import { Previews } from "./Previews";
import { SkinAbout } from "./SkinAbout";
import { SkinFacts } from "./SkinFacts";
import { SkinForms } from "./SkinForms";
import { SkinOwn } from "./SkinOwn";
import { formOf, SkinSplash } from "./SkinSplash";
import { SkinTools } from "./SkinTools";
import { layoutOf } from "./things";

/** what the parts of the page show something of */
export interface SkinPartProps {
  t: Translate;
  state: SkinsState;
  skin: Skin;
}

/** SkinPage's props */
export interface SkinPageProps extends Omit<SkinPartProps, "skin"> {
  /** as the list has it */
  skin: ListedSkin;
  /** everything about it, when it is there */
  whole?: Skin;
}

/** where the heading leads to all of them */
const MOST_ROWS = 2;

/** the name and the picture stand at once, and what is below them comes in one piece */
export const SkinPage: FunctionComponent<SkinPageProps> = ({ t, state, skin, whole }) => {
  const known = whole ?? skin;
  const isReady = state.assetsOf(skin) !== undefined;
  return (
    <>
      <PageHeader t={t} state={state} tools={<SkinTools t={t} state={state} skin={known} />}>
        <SkinFacts t={t} state={state} skin={skin} />
      </PageHeader>
      <SkinSplash t={t} state={state} skin={known} />
      {whole && isReady ? (
        <Rest t={t} state={state} skin={whole} />
      ) : (
        <div class="page-rest" aria-busy />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinPage.displayName = "SkinPage";
}

/** what a skin does not have is not there either */
function Rest({ t, state, skin }: SkinPartProps) {
  const form = formOf(state, skin);
  return (
    <>
      <SkinForms t={t} state={state} skin={skin} />
      <SkinAbout state={state} skin={skin} text={form.description} />
      <SkinOwn t={t} state={state} skin={skin} />
      <ChromaStage t={t} state={state} skin={skin} />
      <Previews t={t} state={state} skin={skin} />
      <Downloads t={t} state={state} form={form} />
      <Others t={t} state={state} skin={skin} />
    </>
  );
}

/** most skins are of one line, some of two */
function Others({ t, state, skin }: SkinPartProps) {
  const { champion, championName, lines } = skin;
  const layout = layoutOf(t, state, "skins");
  return (
    <>
      {lines.map((id) => {
        const name = thingOf(state, "lines", id)?.name ?? "";
        return (
          <TileShelf
            key={id}
            state={state}
            title={name}
            lang={langOf(state, name)}
            to={{ kind: "lines", key: id }}
            things={skinsOfLine(state, id).filter(({ thing }) => thing.id !== skin.id)}
            layout={layout}
            mostRows={MOST_ROWS}
          />
        );
      })}
      <TileShelf
        state={state}
        title={t("allOf", { name: championName })}
        to={{ kind: "skins", key: "", filters: { of: [champion] } }}
        things={skinsOf(state, champion).filter(({ thing }) => thing.id !== skin.id)}
        layout={layout}
        mostRows={MOST_ROWS}
      />
    </>
  );
}
