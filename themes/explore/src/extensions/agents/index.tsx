// VALORANT's agents with their abilities, the skins of its weapons, and everything else players collect
// (?view=agents, see state/address.ts). A program on the server reads them from the game's files and writes
// them down (state/files.ts).
//
// The setup makes the state (state/agents.ts, signals) and renders it in #center (view.center).
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/change-rows.css";
import "../../styles/picture-menu.css";
import "../../styles/list-views.css";
import "../../styles/number-table.css";
import "./agents.css";
import "./match.css";
import { AgentsView } from "./components/AgentsView";
import type manifest from "./manifest";
import { createAgents } from "./state/agents";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t } = ext;
  const state = createAgents(route.patch || "val/latest", signal);
  const center = page.render("view.center", <AgentsView t={t} state={state} />, {
    class: "numbers list-view list-pages agents",
  });
  focusOnSlash(center, signal);
});
