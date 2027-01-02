// What a patch changed (?view=changes, see state/address.ts). A program on the server compares each
// patch with the one before it and writes the result down (state/files.ts, served under /changes/).
//
// The setup makes the state (state/changes.ts, signals) and renders it in the sheet (view).
import { definePage } from "../../api";
import { loadChangeWords } from "../../lib/changes/change-words";
import { connectCopyButtons } from "../../lib/clipboard";
import { withShared } from "../../lib/dict";
import { focusOnSlash } from "../../lib/focus-on-slash";
import "../../styles/change-rows.css";
import "../../styles/game-views.css";
import "../../styles/tool-views.css";
import "../../styles/side-views.css";
import "../../styles/number-views.css";
import "../../styles/list-views.css";
import "./changes.css";
import { ChangesView } from "./components/ChangesView";
import { PatchChoice } from "./components/PatchChoice";
import type manifest from "./manifest";
import { createChanges } from "./state/changes";

/** asked for along with the extension's own texts, so that neither waits for the other */
const changeWords = loadChangeWords();

export const page = definePage<typeof manifest>(async (ext) => {
  const { page, route, signal } = ext;
  const t = withShared(ext.t, await changeWords);
  if (signal.aborted) {
    return;
  }
  const changes = createChanges(route.patch || route.home, t, signal);
  page.render("view.bar", <PatchChoice t={t} changes={changes} />);
  const center = page.render("view", <ChangesView t={t} changes={changes} />, {
    class: "numbers list-view list-pages changes",
  });
  focusOnSlash(center, signal);
  connectCopyButtons(ext, center);
});
