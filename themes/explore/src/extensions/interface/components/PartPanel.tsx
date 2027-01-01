// What there is to know about the part that is picked: beside nothing on a wide page, where its place says what a press
// does until something is picked, and a sheet over the lower half of a phone, which Back closes.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { PageLink } from "../../../components/PageLink";
import { StatGrid } from "../../../components/StatGrid";
import { wordFor } from "../../../lib/words";
import type { Part } from "../state/files";
import type { InterfaceState } from "../state/interface";
import type { OpenScreen } from "../state/open-screen";
import { drawnPicture } from "../state/pictures";
import type { Placed } from "../state/plan";
import { GamePicture } from "./GamePicture";
import { kindName } from "./ScreenParts";
import { NAMES_IN, sizeOf } from "./tiles";

/** PartPanel's props */
export interface PartPanelProps {
  state: InterfaceState;
  screen: OpenScreen;
}

/** Escape closes it too */
export const PartPanel: FunctionComponent<PartPanelProps> = ({ state, screen }) => {
  const { t } = state;
  const picked = screen.picked.value;
  // the sheet leaves with what was in it
  const last = useRef<Placed>();
  last.current = picked ?? last.current;
  const isOpen = picked !== undefined;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && screen.picked.peek()) {
        // the screen's own sheet stays
        event.preventDefault();
        screen.pick("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen]);

  return (
    <section class={isOpen ? "part-panel is-open" : "part-panel"} aria-label={t("part")}>
      {isOpen || last.current ? (
        <div class="part-panel__inside" aria-hidden={!isOpen}>
          <About state={state} screen={screen} placed={(picked ?? last.current) as Placed} />
        </div>
      ) : null}
      <p class="part-panel__hint">{t("pickHint")}</p>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  PartPanel.displayName = "PartPanel";
}

type AboutProps = PartPanelProps & { placed: Placed };

function About({ state, screen, placed }: AboutProps) {
  const { t, words, byId } = state;
  const { part, box, button } = placed;
  const picture = byId.pictures.value.get(part.picture ?? "");
  const text = words.texts.value[part.key ?? ""];
  const stats = [];
  if (box) {
    const place = `${Math.round(box.x)}, ${Math.round(box.y)}`;
    stats.push(
      { id: "size", name: t("size"), value: sizeOf(box.w, box.h) },
      { id: "place", name: t("place"), value: place },
    );
  }
  if (part.font) {
    stats.push({ id: "font", name: t("letters"), value: String(part.font) });
  }

  const isShown = screen.isShown(placed);
  const buttonShown = part.states ? part : button;
  return (
    <>
      <header>
        <span class="part-panel__picture is-checked">
          {picture && (
            <GamePicture
              picture={picture}
              source={drawnPicture(state.folder, picture.id)}
              ratio={1}
              most={3}
            />
          )}
        </span>
        <div>
          <h3>
            <code>{part.id}</code>
          </h3>
          <p>{kindName(state, part.kind)}</p>
        </div>
        <button
          type="button"
          class="part-panel__close"
          title={t("close")}
          aria-label={t("close")}
          onClick={() => screen.pick("")}
        >
          <Icon name="x" class="sm" />
        </button>
      </header>
      <StatGrid stats={stats} />
      {text && (
        <p class="part-panel__words" lang={words.lang()}>
          {text}
        </p>
      )}
      <div class="part-panel__ways">
        {picture && (
          <PageLink state={state} to={{ kind: "pictures", key: picture.id }} class="btn">
            <span lang={NAMES_IN}>{picture.name}</span>
            <Icon name="right" class="sm" />
          </PageLink>
        )}
        <button type="button" class="chip" onClick={() => screen.turnPart(placed)}>
          <Icon name={isShown ? "eye-off" : "eye"} class="sm" />
          {t(isShown ? "hide" : "show")}
        </button>
        {button && (
          <button type="button" class="chip" onClick={() => screen.pick(button.id)}>
            <code>{button.id}</code>
          </button>
        )}
      </div>
      {buttonShown && <States state={state} screen={screen} button={buttonShown} />}
    </>
  );
}

/** how a button looks in each of its states: a finger has no other way to see it */
function States({ state, screen, button }: PartPanelProps & { button: Part }) {
  const { t } = state;
  const names = Object.keys(button.states ?? {});
  if (names.length < 2) {
    return null;
  }
  const shown = screen.stateOf(button);

  return (
    <div class="part-panel__states" role="group" aria-label={t("states")}>
      {names.map((name) => (
        <button
          key={name}
          type="button"
          class="chip"
          aria-pressed={name === shown}
          onClick={() => screen.pickState(button, name)}
        >
          {wordFor(t, "state", name)}
        </button>
      ))}
    </div>
  );
}
