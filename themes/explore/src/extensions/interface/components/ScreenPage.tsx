// One screen of the game, drawn live: the stage, the list of its parts beside it, and what there is to know about the
// part that is picked.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ListHeader } from "../../../components/ListHeader";
import { TileShelf } from "../../../components/TileShelf";
import { interfaceFile } from "../../../lib/interface-url";
import type { Listed } from "../state/files";
import type { InterfaceState } from "../state/interface";
import { modeName } from "../state/lists";
import { type OpenScreen, openScreen } from "../state/open-screen";
import { PartPanel } from "./PartPanel";
import { ScreenParts } from "./ScreenParts";
import { ScreenStage } from "./ScreenStage";
import { layoutOf, NAMES_IN } from "./tiles";

/** ScreenPage's props */
export interface ScreenPageProps {
  state: InterfaceState;
  /** the screen's id: its file is asked for at once, beside the list that has its name */
  id: string;
}

const MOST_ROWS = 2;

/** everything has its place before the files are there; what the screen needs is given back with the page */
export const ScreenPage: FunctionComponent<ScreenPageProps> = ({ state, id }) => {
  const { t } = state;
  const [screen] = useState(() => openScreen(state, id));
  useEffect(() => {
    screen.file.want();
    return screen.close;
  }, [screen]);
  const listed = state.shown.value;

  return (
    <>
      <ListHeader
        state={state}
        label={t("screens")}
        isPlain
        headOf={({ thing: { name } }) => ({ name, lang: NAMES_IN })}
        isLong
        file={{ href: interfaceFile(state.folder, `screens/${id}.json`), title: t("screenFile") }}
      >
        {listed &&
          [t(`game_${listed.thing.game ?? "lol"}`), modeName(t, listed.thing.mode)]
            .filter(Boolean)
            .join(" · ")}
      </ListHeader>
      <div class="screen-page">
        <Opening state={state} screen={screen} />
        <ScreenStage state={state} screen={screen} />
        <ScreenParts state={state} screen={screen} />
        <PartPanel state={state} screen={screen} />
      </div>
      <p class="hint">{t("drawnHint")}</p>
      <ItsPictures state={state} id={id} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ScreenPage.displayName = "ScreenPage";
}

/** as the game opens it, or everything at once */
function Opening({ state, screen }: { state: InterfaceState; screen: OpenScreen }) {
  const { t } = state;
  const isAll = screen.isAll.value;
  const choices = [
    { title: t("asOpened"), isOn: !isAll, isEverything: false },
    { title: t("everything"), isOn: isAll, isEverything: true },
  ];
  return (
    <div class="tabs screen-opening" role="group" aria-label={t("whatShows")}>
      {choices.map(({ title, isOn, isEverything }) => (
        <button
          key={title}
          type="button"
          class={isOn ? "on" : ""}
          aria-pressed={isOn}
          onClick={() => screen.showAll(isEverything)}
        >
          {title}
        </button>
      ))}
    </div>
  );
}

function ItsPictures({ state, id }: ScreenPageProps) {
  const { t, lists } = state;
  const things = lists.pictures.value
    .filter(({ screens }) => screens.includes(id))
    .map((thing): Listed => ({ kind: "pictures", thing }));
  return (
    <TileShelf
      state={state}
      title={t("itsPictures")}
      to={{ kind: "pictures", key: "", filters: { on: [id] } }}
      things={things}
      layout={layoutOf(state, "pictures")}
      mostRows={MOST_ROWS}
    />
  );
}
