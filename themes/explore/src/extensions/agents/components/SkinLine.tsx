// The skins of a skin line under its name, which leads to its page.
import type { FunctionComponent } from "preact";
import { TileShelf } from "../../../components/TileShelf";
import type { AgentsState } from "../state/agents";
import type { Listed, Theme } from "../state/files";
import { langOf } from "../state/library";
import { layoutOf } from "./things";

/** SkinLine's props */
export interface SkinLineProps {
  state: AgentsState;
  theme: Theme;
  /** the id of the one whose page it is on */
  without?: string;
}

export const SkinLine: FunctionComponent<SkinLineProps> = ({ state, theme, without }) => (
  <TileShelf
    state={state}
    title={theme.name}
    lang={langOf(state, theme.name)}
    to={{ kind: "themes", key: theme.id }}
    things={state.lists.skins.value
      .filter((skin) => skin.theme === theme.id && skin.id !== without)
      .map((thing): Listed => ({ kind: "skins", thing }))}
    layout={layoutOf(state, "skins", { isOwnerKnown: true })}
  />
);

if (import.meta.env.MODE === "development") {
  SkinLine.displayName = "SkinLine";
}
