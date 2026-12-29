// Some skins, stickers and the like under a heading, as tiles; titles have no picture and are rows.
import type { FunctionComponent } from "preact";
import { ArtTiles } from "../../../components/ArtTiles";
import { NameRow } from "../../../components/NameRow";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import type { ThingKind } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { SHAPES, tileOf } from "./things";

/** ThingTiles' props */
export interface ThingTilesProps {
  t: Translate;
  state: FightersState;
  title: string;
  kind: ThingKind;
  things: Listed[];
}

/** those of one fighter, whose name does not have to be on each; nothing when there are none */
export const ThingTiles: FunctionComponent<ThingTilesProps> = (props) => {
  const { t, state, title, kind, things } = props;
  if (kind === "titles" && things.length > 0) {
    return <TitleRows {...props} />;
  }
  return (
    <ArtTiles
      title={title}
      shape={SHAPES[kind]}
      tiles={things.map((listed) => ({
        key: listed.thing.id,
        link: state.linkTo({ kind, key: listed.thing.id }),
        thing: tileOf(t, state, listed, { isOwnerKnown: true }),
      }))}
    />
  );
};

if (import.meta.env.MODE === "development") {
  ThingTiles.displayName = "ThingTiles";
}

function TitleRows({ t, state, title, kind, things }: ThingTilesProps) {
  return (
    <section class="numbers-group">
      <h3>
        {title}
        <span class="num">{things.length}</span>
      </h3>
      <div class="name-rows">
        {things.map((listed) => (
          <PageLink
            key={listed.thing.id}
            state={state}
            to={{ kind, key: listed.thing.id }}
            class="name-row"
          >
            <NameRow thing={tileOf(t, state, listed, { isOwnerKnown: true })} />
          </PageLink>
        ))}
      </div>
    </section>
  );
}
