// A skin: its picture, its text and its colours.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { ArtTile } from "../../../components/ArtTile";
import type { Translate } from "../../../lib/dict";
import { clearPicture, pictureOf } from "../../../lib/version-pictures";
import type { FightersState } from "../state/fighters";
import type { Skin } from "../state/files";
import { fighterOf, langOf } from "../state/library";
import { ownedBy } from "../state/lists";
import { PageHeader } from "./PageHeader";
import { ThingTiles } from "./ThingTiles";
import { SHAPES } from "./things";

/** SkinPage's props */
export interface SkinPageProps {
  t: Translate;
  state: FightersState;
  skin: Skin;
}

/** its colours are beside the picture, and below are the fighter's other skins */
export const SkinPage: FunctionComponent<SkinPageProps> = ({ t, state, skin }) => {
  const { id, description, picture, fighter } = skin;
  const others = ownedBy(state, "skins", fighter).filter(({ thing }) => thing.id !== id);
  const owner = fighterOf(state, fighter)?.name ?? fighter;
  return (
    <>
      <PageHeader t={t} state={state} />
      <ArtPage
        picture={clearPicture(state.version, picture)}
        shape="is-square"
        label={t("fullPicture")}
      >
        {description && (
          <p class="about-text" lang={langOf(state, description)}>
            {description}
          </p>
        )}
      </ArtPage>
      <Colours t={t} state={state} skin={skin} />
      <ThingTiles
        t={t}
        state={state}
        title={t("moreSkins", { name: owner })}
        kind="skins"
        things={others}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinPage.displayName = "SkinPage";
}

/** most have no picture in the game's files, and the first one is the picture above: those are names */
function Colours({ t, state, skin: { colours, picture } }: SkinPageProps) {
  const drawn = colours.filter((colour) => colour.picture && colour.picture !== picture);
  const named = colours.filter((colour) => !drawn.includes(colour));
  return (
    <section class="numbers-group">
      <h3>
        {t("colours")}
        <span class="num">{colours.length}</span>
      </h3>
      <ul class="colour-names">
        {named.map(({ id, name }) => (
          <li key={id} lang={langOf(state, name)}>
            {name}
          </li>
        ))}
      </ul>
      {drawn.length > 0 && (
        <div class="art-tiles colour-tiles" style={{ "--tile": `${SHAPES.skins.width}px` }}>
          {drawn.map(({ id, name, picture: path }) => (
            <div key={id} class={SHAPES.skins.look}>
              <ArtTile
                thing={{
                  name,
                  lang: langOf(state, name),
                  source: pictureOf(state.version, path, 320),
                }}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
