// Compares a file between two patches (?view=compare&file=<name>&with=<patch>, see state/address.ts).
// A worker reads both versions and finds what is different (src/workers/compare); the components draw
// it as values, as lines, or as two pictures. "/" goes to the filter.
import { defineExtension } from "../../api";
import { focusOnSlash } from "../../lib/focus-on-slash";
import { Compare } from "./components/Compare";
import type manifest from "./manifest";
import { createCompare } from "./state/compare";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "./compare.css";

export default defineExtension<typeof manifest>((ext) => {
  const { page, route, signal, t, CD } = ext;
  const compare = createCompare(route.patch, CD.pathname, signal);
  const root = page.render("view.root", <Compare t={t} compare={compare} />, {
    class: "view-root--compare",
  });
  focusOnSlash(root, signal);
});
