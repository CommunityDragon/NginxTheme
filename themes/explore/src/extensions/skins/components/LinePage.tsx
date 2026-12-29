// A skin line as a gallery: its story and all of its skins, the newest first, then the other lines of its
// world.
import type { FunctionComponent } from "preact";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import type { Line, Listed } from "../state/files";
import { langOf } from "../state/library";
import { skinsOfLine } from "../state/lists";
import type { SkinsState } from "../state/skins";
import { PageHeader } from "./PageHeader";
import { PatchLink } from "./PatchLink";
import { layoutOf } from "./things";

/** LinePage's props */
export interface LinePageProps {
  t: Translate;
  state: SkinsState;
  line: Line;
}

/** a world with one line has the line's name */
export const LinePage: FunctionComponent<LinePageProps> = ({ t, state, line }) => {
  const { id, name, description, universes } = line;
  const worlds = universes.filter((world) => world.name !== name).map((world) => world.name);
  return (
    <>
      <PageHeader t={t} state={state}>
        {worlds.map((world) => (
          <span key={world} lang={langOf(state, world)}>
            {`${world} · `}
          </span>
        ))}
        <PatchLink t={t} state={state} of={{ kind: "lines", thing: line }} />
      </PageHeader>
      {description && (
        <section class="numbers-card">
          <p class="about-text" lang={langOf(state, description)}>
            {description}
          </p>
        </section>
      )}
      <TileShelf
        state={state}
        title={t("skins")}
        things={skinsOfLine(state, id)}
        layout={layoutOf(t, state, "skins", { isGallery: true })}
      />
      {universes.map((world) => (
        <TileShelf
          key={world.id}
          state={state}
          title={world.name}
          lang={langOf(state, world.name)}
          things={linesOf(state, world.id).filter(({ thing }) => thing !== line)}
          layout={layoutOf(t, state, "lines")}
        />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  LinePage.displayName = "LinePage";
}

const linesOf = ({ lists }: SkinsState, world: number): Listed[] =>
  lists.lines.value
    .filter(({ universes }) => universes.some(({ id }) => id === world))
    .map((thing) => ({ kind: "lines", thing }));
