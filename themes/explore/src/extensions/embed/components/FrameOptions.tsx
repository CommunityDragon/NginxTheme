// What one can pick for the frame: its size, what is over the stage, what is behind it, and the language.
import type { Signal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import type { Translate } from "../../../lib/dict";
import { languageName } from "../../../lib/language-name";
import { type FrameState, type Ground, LEAST, MOST, SHAPES, sideOf } from "../state/frame";

/** FrameOptions' props */
export interface FrameOptionsProps {
  t: Translate;
  frame: FrameState;
}

const GROUNDS: Ground[] = ["own", "transparent", "colour"];

/** every language that the frame's texts are in (src/embed/i18n) has a file of this sheet's */
const LANGUAGES = Object.keys(import.meta.glob("../i18n/*.json"))
  .map((file) => file.slice(file.lastIndexOf("/") + 1, -".json".length))
  .map((tag) => ({ tag, name: languageName(tag.toLowerCase().replace("-", "_")) }))
  .sort((one, other) => one.name.localeCompare(other.name, "en"));

/** a row for each */
export const FrameOptions: FunctionComponent<FrameOptionsProps> = ({ t, frame }) => (
  <div class="embed-options">
    <Size t={t} frame={frame} />
    <Switch text={t("controls")} isOn={frame.hasControls} />
    <Switch text={t("turning")} isOn={frame.isTurning} />
    <Background t={t} frame={frame} />
    <label class="embed-options__row">
      <span>{t("language")}</span>
      <select
        class="embed-options__select"
        value={frame.lang.value}
        onChange={(e) => {
          frame.lang.value = e.currentTarget.value;
        }}
      >
        <option value="">{t("visitors")}</option>
        {LANGUAGES.map(({ tag, name }) => (
          <option key={tag} value={tag} lang={tag}>
            {name}
          </option>
        ))}
      </select>
    </label>
  </div>
);

if (import.meta.env.MODE === "development") {
  FrameOptions.displayName = "FrameOptions";
}

/** a shape, or a width and a height of one's own */
function Size({ t, frame: { size, isLimited } }: FrameOptionsProps) {
  const { id: picked, width, height } = size.value;
  const side = (name: "width" | "height") => (
    <input
      type="number"
      class="embed-options__side"
      min={LEAST}
      max={MOST}
      aria-label={t(name)}
      value={size.value[name]}
      onChange={(e) => {
        const typed = sideOf(e.currentTarget.value);
        size.value = typed ? { width, height, [name]: typed } : { ...size.value };
      }}
    />
  );

  return (
    <fieldset class="embed-options__size">
      <legend>{t("size")}</legend>
      <div class="embed-options__choices">
        {SHAPES.map((shape) => (
          <button
            key={shape.id}
            type="button"
            class="chip"
            aria-pressed={shape.id === picked}
            onClick={() => {
              size.value = shape;
            }}
          >
            {t(shape.id)}
          </button>
        ))}
        <span class="embed-options__sides">
          {side("width")} × {side("height")}
        </span>
      </div>
      <small>{isLimited.value ? t("limited", { width }) : t("fits")}</small>
    </fieldset>
  );
}

function Switch({ text, isOn }: { text: string; isOn: Signal<boolean> }) {
  return (
    <label class="embed-options__row">
      <span>{text}</span>
      <ToggleSwitch
        checked={isOn.value}
        label={text}
        onToggle={() => {
          isOn.value = !isOn.value;
        }}
      />
    </label>
  );
}

function Background({ t, frame: { ground, colour } }: FrameOptionsProps) {
  return (
    <fieldset class="embed-options__row">
      <legend>{t("background")}</legend>
      <div class="embed-options__choices">
        {GROUNDS.map((id) => (
          <button
            key={id}
            type="button"
            class="chip"
            aria-pressed={id === ground.value}
            onClick={() => {
              ground.value = id;
            }}
          >
            {t(id)}
          </button>
        ))}
        <input
          type="color"
          class="embed-options__colour"
          aria-label={t("colour")}
          value={colour.value}
          onChange={(e) => {
            colour.value = e.currentTarget.value;
            ground.value = "colour";
          }}
        />
      </div>
    </fieldset>
  );
}
