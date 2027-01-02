// The colours that a model comes in, under the stage: a small picture for each, and the name of the one it has
// on. Its styles are in models.css.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { toMiddle } from "../../../lib/scroll-row";
import type { Colour } from "../state/files";
import type { ModelsState } from "../state/models";

/** ColourRow's props */
export interface ColourRowProps {
  t: Translate;
  state: Pick<ModelsState, "form" | "colour" | "paints" | "prepareColour" | "pickColour">;
  /** what shows most likely has several: its place is kept until that is known */
  isExpected: boolean;
}

/** nothing for a model with one colour; the model changes at once, as its file has all of them */
export const ColourRow: FunctionComponent<ColourRowProps> = ({ t, state, isExpected }) => {
  const { colours = [] } = state.form.value ?? {};
  const picked = state.colour.value;
  const row = useRef<HTMLDivElement>(null);
  // a link can lead to one that is out of sight on a phone
  useEffect(() => {
    const button = row.current?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (row.current && button) {
      toMiddle(row.current, button);
    }
  }, [picked]);

  if (!state.form.value && isExpected) {
    return <div class="model-colours" />;
  }
  if (colours.length < 2 || !picked) {
    return null;
  }
  const nameOf = ({ name }: Colour) => name || t("standard");
  return (
    <div class="model-colours">
      <div class="model-colours__row" role="group" aria-label={t("colours")} ref={row}>
        {colours.map((colour) => (
          <button
            key={colour.id}
            type="button"
            class="model-colour"
            aria-pressed={colour === picked}
            aria-label={nameOf(colour)}
            title={nameOf(colour)}
            onPointerEnter={() => state.prepareColour(colour)}
            onFocus={() => state.prepareColour(colour)}
            onClick={() => state.pickColour(colour)}
          >
            <Swatch state={state} colour={colour} />
          </button>
        ))}
      </div>
      <p class="model-colours__name" lang={picked.name ? picked.lang : undefined}>
        {nameOf(picked)}
      </p>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ColourRow.displayName = "ColourRow";
}

/** the game's own swatch, or the colours that the model's pictures have most of */
function Swatch({ state, colour }: Pick<ColourRowProps, "state"> & { colour: Colour }) {
  const { id, swatch } = colour;
  if (swatch) {
    return <img src={swatch} alt="" width={36} height={36} />;
  }
  const paints = state.paints.value.get(id) ?? [];
  return (
    <span class="model-colour__paints" aria-hidden="true">
      {paints.map((paint, place) => (
        <span key={place} style={{ background: paint }} />
      ))}
    </span>
  );
}
