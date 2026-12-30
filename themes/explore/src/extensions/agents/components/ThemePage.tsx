// A theme, the makers' word for a skin line: the picture of its bundle, and everything in it.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import { fullPicture } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Listed, Theme } from "../state/files";
import { thingOf } from "../state/library";
import { OwnThings } from "./OwnThings";
import { PageHeader } from "./PageHeader";
import { layoutOf } from "./things";

/** ThemePage's props */
export interface ThemePageProps {
  t: Translate;
  state: AgentsState;
  theme: Theme;
}

/** what there is of the theme besides its skins */
const OWN = ["cards", "sprays", "buddies", "titles", "flex", "bundles"] as const;

/** the store has no picture of many */
export const ThemePage: FunctionComponent<ThemePageProps> = ({ t, state, theme }) => {
  const { id, name, picture, skins } = theme;
  const things = skins
    .map((skin) => thingOf(state, "skins", skin))
    .flatMap((thing): Listed[] => (thing ? [{ kind: "skins", thing }] : []));
  // one that came back is there once for each time
  const sameNamed = state.lists.themes.value
    .filter((one) => one.name === name && one !== theme)
    .map((thing): Listed => ({ kind: "themes", thing }));

  return (
    <>
      <PageHeader t={t} state={state}>
        {t("a_theme")}
      </PageHeader>
      {picture && (
        <ArtPage
          shape="is-alone"
          picture={fullPicture(state.version, picture)}
          label={t("fullPicture")}
        />
      )}
      <TileShelf
        state={state}
        title={t("skins")}
        things={things}
        layout={layoutOf(state, "skins", { isOwnerKnown: true })}
      />
      <OwnThings t={t} state={state} owner={id} kinds={OWN.filter(state.hasKind)} />
      <TileShelf
        state={state}
        title={t("themes")}
        things={sameNamed}
        layout={layoutOf(state, "themes")}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ThemePage.displayName = "ThemePage";
}
