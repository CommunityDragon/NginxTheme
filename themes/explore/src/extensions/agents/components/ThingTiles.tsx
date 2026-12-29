// The things of a kind under a heading on a page: all skins of a weapon, the other skins of a theme.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { PageLink } from "../../../components/PageLink";
import { ShelfRows } from "../../../components/ShelfRows";
import type { ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { layoutOf, type Told } from "./things";

/** ThingTiles' props */
export interface ThingTilesProps extends Told {
  state: AgentsState;
  title: string;
  /** of the title, when it is not in the page's language */
  lang?: string;
  /** the page that the heading leads to */
  to?: { kind: ThingKind; key: string };
  kind: ThingKind;
  things: Listed[];
}

/** nothing when there are none */
export const ThingTiles: FunctionComponent<ThingTilesProps> = (props) => {
  const { state, title, lang, to, kind, things, isOwnerKnown } = props;
  if (things.length === 0) {
    return null;
  }
  const heading = (
    <>
      <span lang={lang}>{title}</span>
      <span class="num">{things.length.toLocaleString(window.CD.lang)}</span>
    </>
  );

  return (
    <section class="numbers-group">
      <h3>
        {to ? (
          <PageLink state={state} to={to} class="shelf-link">
            {heading}
            <Icon name="right" class="sm" />
          </PageLink>
        ) : (
          heading
        )}
      </h3>
      <ShelfRows state={state} things={things} layout={layoutOf(state, kind, { isOwnerKnown })} />
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ThingTiles.displayName = "ThingTiles";
}
