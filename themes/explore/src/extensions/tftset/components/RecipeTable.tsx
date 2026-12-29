// What each two components make, as the table players know it: one down the side, one along the top.
import type { FunctionComponent } from "preact";
import { useMemo, useState } from "preact/hooks";
import { GivenStats } from "../../../components/GivenStats";
import type { Translate } from "../../../lib/dict";
import { givenBy } from "../state/amounts";
import type { Item } from "../state/files";
import { pictureOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";
import { SetText } from "./SetText";

/** RecipeTable's props */
export interface RecipeTableProps {
  t: Translate;
  state: SetState;
  /** the others stay where they are, but step back */
  isShown: (item: Item) => boolean;
}

const pairOf = (parts: string[]) => [...parts].sort().join("+");

/** beside it is what was last under the pointer; on a phone a tap opens the item */
export const RecipeTable: FunctionComponent<RecipeTableProps> = ({ t, state, isShown }) => {
  const [pointed, setPointed] = useState<Item | undefined>();
  const items = state.items.value;
  const parts = useMemo(() => items.filter(({ kind }) => kind === "component"), [items]);
  const made = useMemo(
    () =>
      new Map(items.filter(({ from }) => from.length === 2).map((one) => [pairOf(one.from), one])),
    [items],
  );
  const shown = pointed ?? items.find(({ kind }) => kind === "craftable");
  const picture = (item: Item) => (
    <PageLink
      state={state}
      to={{ kind: "items", key: item.key }}
      class={isShown(item) ? undefined : "is-aside"}
    >
      <img
        src={pictureOf(state.version, item.icon)}
        alt={item.name}
        width={40}
        height={40}
        loading="lazy"
        onPointerEnter={() => setPointed(item)}
      />
    </PageLink>
  );

  if (parts.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group recipes">
      <h3>{t("recipes")}</h3>
      <div class="recipes__both">
        <table>
          <thead>
            <tr>
              <td />
              {parts.map((part) => (
                <th key={part.key} scope="col">
                  {picture(part)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {parts.map((down) => (
              <tr key={down.key}>
                <th scope="row">{picture(down)}</th>
                {parts.map((along) => {
                  const item = made.get(pairOf([down.key, along.key]));
                  return <td key={along.key}>{item && picture(item)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {shown && <Pointed t={t} state={state} item={shown} />}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  RecipeTable.displayName = "RecipeTable";
}

/** what an item is made of, gives and does */
function Pointed({ t, state, item }: Omit<RecipeTableProps, "isShown"> & { item: Item }) {
  const parts = item.from.map((key) => state.byKey.items.value.get(key)?.name);
  return (
    <div class="numbers-card recipes__pointed">
      <h4 lang={state.textLang}>{item.name}</h4>
      {parts.length > 0 && <p lang={state.textLang}>{parts.join(" + ")}</p>}
      <GivenStats stats={givenBy(item, t)} />
      <SetText t={t} state={state} markup={item.markup} />
    </div>
  );
}
