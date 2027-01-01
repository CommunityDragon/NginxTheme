// The Tools sheet: everything there is to see of a game, in the groups of its home page, from any page. And what can be
// done with the folder of the page, in the same groups. They start on the first press of a button that opens one.
import { defineExtension } from "../../api";
import { createSheetSwitch, forgetSheet } from "../../lib/sheet-switch";
import "../../styles/library.css";
import "../../styles/tabs.css";
import "../../styles/tearsheet.css";
import { FolderSheet } from "./components/FolderSheet";
import { LibrarySheet } from "./components/LibrarySheet";
import type manifest from "./manifest";

export default defineExtension<typeof manifest>(({ page, route, signal }) => {
  for (const name of ["library", "folder"]) {
    forgetSheet(name);
  }
  const sheet = createSheetSwitch("library", signal);
  const folder = createSheetSwitch("folder", signal);
  page.render(
    "overlay",
    <>
      <LibrarySheet sheet={sheet} version={route.patch || route.home} />
      <FolderSheet sheet={folder} />
    </>,
  );
  return { commands: { "library.open": sheet.open, "library.folder": folder.open } };
});
