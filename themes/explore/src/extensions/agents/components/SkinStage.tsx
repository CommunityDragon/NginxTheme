// The picture of a skin as large as the game has it, and its colours to choose from: the picture changes in
// its place.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { ListedSkin } from "../state/files";
import { langOf } from "../state/library";

/** SkinStage's props */
export interface SkinStageProps {
  t: Translate;
  state: AgentsState;
  skin: ListedSkin;
  /** false as long as the pictures of its colours are not known */
  isWhole: boolean;
}

type Colour = ListedSkin["colours"][number];

/** the address has the picked colour */
export const SkinStage: FunctionComponent<SkinStageProps> = ({ t, state, skin, isWhole }) => {
  const colours = isWhole ? skin.colours : outlineOf(skin);
  const picked = colours.find(({ id }) => partOf("colour", id) === state.part.value) ?? colours[0];
  const nameOf = ({ colour }: Colour) => (colour === "" ? t("standard") : (colour ?? ""));
  const name = nameOf(picked);

  return (
    <section class="numbers-card skin-stage">
      <StagePicture t={t} state={state} colour={picked} />
      {colours.length > 1 && (
        <div class="skin-stage__colours" role="group" aria-label={t("colours")}>
          {colours.map((colour) => (
            <button
              key={colour.id}
              type="button"
              class="skin-colour"
              aria-pressed={colour === picked}
              aria-label={nameOf(colour)}
              title={nameOf(colour)}
              onPointerEnter={() => loadAhead(state, colour)}
              onClick={() => pick(colour)}
            >
              <Swatch state={state} colour={colour} />
            </button>
          ))}
          <p class="skin-stage__name" lang={langOf(state, name)}>
            {name}
          </p>
        </div>
      )}
    </section>
  );

  /** the skin as it is has no address of its own */
  function pick(colour: Colour) {
    state.pickPart(colour === colours[0] ? "" : partOf("colour", colour.id));
  }
};

if (import.meta.env.MODE === "development") {
  SkinStage.displayName = "SkinStage";
}

/** the first colour is the skin as it is, of which the list has the picture; what the others are called is not known */
const outlineOf = ({ colours: [first, ...others], picture }: ListedSkin): Colour[] =>
  first ? [{ ...first, colour: "", picture }, ...others] : [];

const sourceOf = (state: AgentsState, { picture = null }: Colour) =>
  pictureOf(state.version, picture, 512);

/** a colour is there at once when it is pressed */
function loadAhead(state: AgentsState, colour: Colour) {
  const source = sourceOf(state, colour);
  if (source) {
    new Image().src = source;
  }
}

/** StagePicture's props */
interface StagePictureProps {
  t: Translate;
  state: AgentsState;
  colour: Colour;
}

/** the few colours without a picture keep its room */
function StagePicture({ t, state, colour }: StagePictureProps) {
  if (colour.picture === undefined) {
    return <div class="skin-stage__picture" />;
  }
  if (!colour.picture) {
    return <p class="skin-stage__picture is-missing">{t("noPicture")}</p>;
  }
  return (
    <a
      class="skin-stage__picture"
      href={fileUrl(state.version, colour.picture)}
      title={t("fullPicture")}
    >
      <img src={sourceOf(state, colour)} alt="" />
    </a>
  );
}

/** the game has no swatch for a few: the weapon in that colour is as good */
function Swatch({ state, colour }: { state: AgentsState; colour: Colour }) {
  const { swatch, picture = null } = colour;
  const source = pictureOf(state.version, swatch, 80) ?? pictureOf(state.version, picture, 320);
  return source ? (
    <img src={source} alt="" width={40} height={40} class={swatch ? undefined : "is-weapon"} />
  ) : null;
}
