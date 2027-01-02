// Ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it) and a
// tier ladder of mini crests. Tiers come from the emblem-<tier>.png files of the folder, so it works on
// any patch that has them; the chosen tier is the last part of the address (#/emblems/gold).
import { definePage } from "../../api";
import { EmblemView } from "./components/EmblemView";
import type manifest from "./manifest";
import "../../styles/game-views.css";
import "./emblem.css";

export const page = definePage<typeof manifest>(({ route, page }) => {
  page.render("view", <EmblemView patch={route.patch} folder={route.folder} />);
});
