// The chromas of a skin to choose from by their colours: the picture changes in its place.

import type { FunctionComponent } from "preact";
import { partOf } from "../../../lib/list-address";
import { hasSkinModels } from "../../../lib/skins";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { Chroma } from "../state/files";
import { langOf } from "../state/library";
import { sinceOf } from "../state/lists";
import type { SkinsState } from "../state/skins";
import type { SkinPartProps } from "./SkinPage";
import { modelUrl } from "./SkinTools";
import { patchSentence } from "./texts";

/** the address has the picked one, and first the skin has its own colours */
export const ChromaStage: FunctionComponent<SkinPartProps> = (props) => {
  const { t, state, skin } = props;
  const { chromas, chromaPicture } = skin;
  if (chromas.length === 0) {
    return null;
  }

  const asked = chromas.find(({ id }) => partOf("chroma", id) === state.part.value);
  const picked = asked ?? (chromaPicture ? undefined : chromas[0]);
  const picture = picked ? picked.picture : chromaPicture;
  return (
    <section class="numbers-group">
      <h3>
        {t("chromas")}
        <span class="num">{chromas.length}</span>
      </h3>
      <div class="numbers-card chroma-stage">
        {picture ? (
          <a
            class="chroma-stage__picture"
            href={fileUrl(state.version, picture)}
            title={t("fullPicture")}
          >
            <img src={pictureOf(state.version, picture, 512)} alt="" />
          </a>
        ) : (
          <span class="chroma-stage__picture" />
        )}
        <div class="chroma-stage__side">
          <ChromaHead {...props} chroma={picked} />
          <Swatches {...props} picked={picked} />
          <ChromaTexts {...props} shown={picked?.description} />
        </div>
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ChromaStage.displayName = "ChromaStage";
}

/** its name and the patch it came with */
function ChromaHead({ t, state, skin, chroma }: SkinPartProps & { chroma?: Chroma }) {
  const { version } = state;
  const name = chroma ? chroma.colour || chroma.name : t("standard");
  return (
    <div class="chroma-stage__head">
      <div>
        <h4 lang={langOf(state, name)}>{name}</h4>
        <p>{patchSentence(t, state, { kind: "skins", since: sinceOf(chroma ?? skin) })}</p>
      </div>
      {hasSkinModels(version) && (
        <a class="chip" href={modelUrl(version, skin.champion, chroma?.id ?? skin.id)}>
          {t("in3d")}
        </a>
      )}
    </div>
  );
}

/** how players got it. All texts lie on each other, so that what is below stays in its place */
function ChromaTexts({ state, skin, shown }: SkinPartProps & { shown?: string }) {
  const texts = new Set(skin.chromas.map(({ description }) => description).filter(Boolean));
  return (
    <div class="chroma-stage__texts">
      {[...texts].map((text) => (
        <p
          key={text}
          class={text === shown ? "about-text" : "about-text is-hidden"}
          lang={langOf(state, text)}
        >
          {text}
        </p>
      ))}
    </div>
  );
}

/** the skin itself stands first, with its picture as it has no colours in the files */
function Swatches({ t, state, skin, picked }: SkinPartProps & { picked?: Chroma }) {
  const { chromas, chromaPicture, tile } = skin;
  return (
    <div class="chroma-stage__colours" role="group" aria-label={t("chromas")}>
      {chromaPicture && (
        <button
          type="button"
          class="chroma-swatch"
          aria-pressed={!picked}
          aria-label={t("standard")}
          title={t("standard")}
          onClick={() => state.pickPart("")}
        >
          <img src={pictureOf(state.version, tile, 80)} alt="" />
        </button>
      )}
      {chromas.map((chroma) => (
        <button
          key={chroma.id}
          type="button"
          class="chroma-swatch"
          aria-pressed={chroma === picked}
          aria-label={chroma.colour || chroma.name}
          title={chroma.colour || chroma.name}
          onPointerEnter={() => loadAhead(state, chroma)}
          onClick={() => state.pickPart(partOf("chroma", chroma.id))}
        >
          <span style={{ background: paintOf(chroma) }} />
        </button>
      ))}
    </div>
  );
}

/** two colours have a half each */
const paintOf = ({ colours: [first, second = first] }: Chroma) =>
  `linear-gradient(135deg, ${first} 50%, ${second} 50%)`;

/** a chroma is there at once when it is pressed */
function loadAhead({ version }: SkinsState, { picture }: Chroma) {
  const source = pictureOf(version, picture, 512);
  if (source) {
    new Image().src = source;
  }
}
