// The parts of a screen as a list, scene by scene: a row marks its part on the screen, a press opens what there is to
// know about it, and its eye shows and hides it.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { RowsInSight } from "../../../components/RowsInSight";
import { wordFor } from "../../../lib/words";
import type { Scene } from "../state/files";
import type { InterfaceState } from "../state/interface";
import type { OpenScreen } from "../state/open-screen";
import { drawnPicture } from "../state/pictures";
import type { Placed, Plan } from "../state/plan";

/** ScreenParts' props */
export interface ScreenPartsProps {
  state: InterfaceState;
  screen: OpenScreen;
}

/** a scene is the heading of its parts */
type Row = { scene: Scene; placed?: undefined } | { scene: Scene; placed: Placed };

/** as high as screen.css has a row, with a finger and without */
const ROW = matchMedia("(pointer: coarse)").matches ? 44 : 34;

/** those with the typed text, and the scenes that they are in */
function rowsOf({ scenes, parts }: Plan, typed: string): Row[] {
  const text = typed.trim().toLowerCase();
  const isFound = ({ part }: Placed) => `${part.id} ${part.picture ?? ""}`.includes(text);
  return scenes.flatMap((scene) => {
    const found = parts.filter((placed) => placed.scene === scene && isFound(placed));
    const isNamed = text === "" || scene.id.includes(text);
    return found.length > 0 || isNamed
      ? [{ scene }, ...found.map((placed) => ({ scene, placed }))]
      : [];
  });
}

/** folded up on a phone until it is opened */
export const ScreenParts: FunctionComponent<ScreenPartsProps> = ({ state, screen }) => {
  const { t, isListOpen } = state;
  const [typed, type] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const plan = screen.plan.value;
  const rows = plan ? rowsOf(plan, typed) : [];
  const picked = screen.picked.value;
  const place = picked ? rows.findIndex(({ placed }) => placed === picked) : -1;

  // the row of what is picked on the screen comes into sight, without moving the page
  useEffect(() => {
    const box = list.current;
    const top = place * ROW;
    const isInSight = box && top >= box.scrollTop && top + ROW <= box.scrollTop + box.clientHeight;
    if (box && place >= 0 && !isInSight) {
      box.scrollTop = top - box.clientHeight / 2;
    }
  }, [place]);

  return (
    <section class={isListOpen.value ? "screen-parts is-open" : "screen-parts"}>
      <h3>
        <button
          type="button"
          aria-expanded={isListOpen.value}
          onClick={() => {
            isListOpen.value = !isListOpen.value;
          }}
        >
          {t("parts")}
          <span class="num">{plan?.parts.length.toLocaleString(window.CD.lang)}</span>
          <Icon name="down" class="sm" />
        </button>
      </h3>
      <div class="screen-parts__inside">
        <label class="view-frame__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            autocapitalize="off"
            autocorrect="off"
            value={typed}
            placeholder={t("findPart")}
            aria-label={t("findPart")}
            onInput={(e) => type(e.currentTarget.value)}
          />
        </label>
        <div class="screen-parts__list" ref={list}>
          <RowsInSight
            things={rows}
            keyOf={({ scene, placed }) => (placed ? placed.part.id : `/${scene.id}`)}
            rowHeight={() => ROW}
          >
            {(row) =>
              row.placed ? (
                <PartRow state={state} screen={screen} placed={row.placed} />
              ) : (
                <SceneRow state={state} screen={screen} scene={row.scene} />
              )
            }
          </RowsInSight>
        </div>
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ScreenParts.displayName = "ScreenParts";
}

function SceneRow({ state, screen, scene }: ScreenPartsProps & { scene: Scene }) {
  return (
    <div class="part-row is-scene">
      <PartName id={scene.id} />
      <Eye
        state={state}
        name={scene.id}
        isOn={screen.isOpen(scene)}
        onTurn={() => screen.turnScene(scene)}
      />
    </div>
  );
}

function PartRow({ state, screen, placed }: ScreenPartsProps & { placed: Placed }) {
  const { part } = placed;
  const isPicked = screen.picked.value === placed;
  const isShown = screen.isShown(placed);
  const classes = ["part-row", isPicked && "on", !isShown && "is-hidden"].filter(Boolean).join(" ");
  const mark = (id: string) => {
    screen.hovered.value = id;
  };

  return (
    <div class={classes}>
      <button
        type="button"
        class="part-row__pick"
        aria-pressed={isPicked}
        onClick={() => screen.pick(isPicked ? "" : part.id)}
        onPointerEnter={(e) => e.pointerType !== "touch" && mark(part.id)}
        onPointerLeave={() => mark("")}
        onFocus={() => mark(part.id)}
        onBlur={() => mark("")}
      >
        <span class={part.picture ? "side-picture is-checked" : "side-picture"}>
          {part.picture && (
            <img src={drawnPicture(state.folder, part.picture)} alt="" loading="lazy" />
          )}
        </span>
        <PartName id={part.id} />
        {!part.picture && <small>{kindName(state, part.kind)}</small>}
      </button>
      <Eye state={state} name={part.id} isOn={isShown} onTurn={() => screen.turnPart(placed)} />
    </div>
  );
}

/** the makers' own name. Those of neighbours differ at their end: that always shows */
const LAST_LETTERS = 12;

function PartName({ id }: { id: string }) {
  return (
    <code class="part-row__name" title={id}>
      <span>{id.slice(0, -LAST_LETTERS)}</span>
      <span>{id.slice(-LAST_LETTERS)}</span>
    </code>
  );
}

/** the makers' word is known of most kinds; the others are a number in braces, which says nothing */
export const kindName = ({ t }: InterfaceState, kind: string) =>
  kind.startsWith("{") ? "" : wordFor(t, "kind", kind);

/** Eye's props */
export interface EyeProps {
  state: InterfaceState;
  /** what it shows and hides */
  name: string;
  isOn: boolean;
  onTurn: () => void;
}

function Eye({ state, name, isOn, onTurn }: EyeProps) {
  const title = `${state.t(isOn ? "hide" : "show")}: ${name}`;
  return (
    <button type="button" class="part-row__eye" title={title} aria-label={title} onClick={onTurn}>
      <Icon name={isOn ? "eye" : "eye-off"} class="sm" />
    </button>
  );
}
