// A skin: its splash art, its chromas, what it can do and its pictures, then the other skins of its line and
// of its champion.
import type { FunctionComponent } from "preact";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import type { Skin } from "../state/files";
import { langOf, thingOf } from "../state/library";
import { skinsOf, skinsOfLine } from "../state/lists";
import type { SkinsState } from "../state/skins";
import { ChromaStage } from "./ChromaStage";
import { Downloads } from "./Downloads";
import { PageHeader } from "./PageHeader";
import { Previews } from "./Previews";
import { SkinAbout } from "./SkinAbout";
import { SkinFacts } from "./SkinFacts";
import { formOf, SkinSplash } from "./SkinSplash";
import { SkinTools } from "./SkinTools";
import { layoutOf } from "./things";

/** SkinPage's props */
export interface SkinPageProps {
  t: Translate;
  state: SkinsState;
  skin: Skin;
}

/** where the heading leads to all of them */
const MOST_ROWS = 2;

/** what a skin does not have is not there either */
export const SkinPage: FunctionComponent<SkinPageProps> = ({ t, state, skin }) => {
  const form = formOf(state, skin);
  return (
    <>
      <PageHeader t={t} state={state} tools={<SkinTools t={t} state={state} skin={skin} />}>
        <SkinFacts t={t} state={state} skin={skin} />
      </PageHeader>
      <SkinSplash t={t} state={state} skin={skin} />
      <SkinAbout state={state} skin={skin} text={form.description} />
      <ChromaStage t={t} state={state} skin={skin} />
      <Previews t={t} state={state} skin={skin} />
      <Downloads t={t} state={state} art={form} id={form.id} name={form.name} />
      <Others t={t} state={state} skin={skin} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinPage.displayName = "SkinPage";
}

/** most skins are of one line, some of two */
function Others({ t, state, skin }: SkinPageProps) {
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
            things={skinsOfLine(state, id).filter(({ thing }) => thing !== skin)}
            layout={layout}
            mostRows={MOST_ROWS}
          />
        );
      })}
      <TileShelf
        state={state}
        title={t("allOf", { name: championName })}
        to={{ kind: "skins", key: "", filters: { of: [champion] } }}
        things={skinsOf(state, champion).filter(({ thing }) => thing !== skin)}
        layout={layout}
        mostRows={MOST_ROWS}
      />
    </>
  );
}
