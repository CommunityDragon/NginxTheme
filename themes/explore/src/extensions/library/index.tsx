// The Tools sheet: everything there is to see of a game, in the groups of its home page, from any page. It starts on
// the first press of a button that opens it.
import { defineExtension } from "../../api";
import { createSheetSwitch } from "../../lib/sheet-switch";
import "../../styles/library.css";
import "../../styles/tabs.css";
import "../../styles/tearsheet.css";
import { LibrarySheet } from "./components/LibrarySheet";
import type manifest from "./manifest";

export default defineExtension<typeof manifest>(({ page, route, signal }) => {
  const sheet = createSheetSwitch("library", signal);
  page.render("overlay", <LibrarySheet sheet={sheet} version={route.patch || route.home} />);
  return { commands: { "library.open": sheet.open } };
});
