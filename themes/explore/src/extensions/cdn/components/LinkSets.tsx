// All links of a thing, under their headings.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { ShortLinksState } from "../state/short-links";
import { LinkTile } from "./LinkTile";
import { GROUPS, groupOf } from "./words";

/** LinkSets' props */
export interface LinkSetsProps {
  t: Translate;
  state: ShortLinksState;
  /** shows a link large */
  onPick: (key: string) => void;
}

/** a heading without links is left out */
export const LinkSets: FunctionComponent<LinkSetsProps> = ({ t, state, onPick }) => {
  const links = state.thingLinks.value;
  const current = state.current.value;
  return (
    <>
      {GROUPS.map((group) => ({ group, own: links.filter((one) => groupOf(one) === group) }))
        .filter(({ own }) => own.length > 0)
        .map(({ group, own }) => (
          <section key={group} class="numbers-group">
            <h3>{t(`groups.${group}`)}</h3>
            <div class="link-tiles">
              {own.map((one) => (
                <LinkTile
                  key={one.key}
                  t={t}
                  state={state}
                  one={one}
                  isPicked={one.key === current?.key}
                  onPick={() => onPick(one.key)}
                />
              ))}
            </div>
          </section>
        ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  LinkSets.displayName = "LinkSets";
}
