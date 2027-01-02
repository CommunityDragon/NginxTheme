// Where the phone's sheet hangs on iPhone Safari 26 (html.edge). What is fixed ends there at Safari's toolbar; what
// hangs in the layer of the site's bar (#no, styles/nav.css) can go on under it, and stays where it is on the screen.
// The panel is in there for as long as a file is selected, and in the page's column otherwise.
import { overscanTop } from "../../../lib/scroll";

/** returns what puts the panel in its place, for whether it is a sheet now */
export function panelPlace(panel: HTMLElement, signal: AbortSignal) {
  const layer = document.getElementById("no");
  const column = document.createComment("details");
  let isSheet = false;

  const put = () => {
    const isInLayer = panel.parentElement === layer;
    const shouldBe = isSheet && overscanTop() > 0;
    if (shouldBe && !isInLayer) {
      panel.before(column);
      layer?.append(panel);
    } else if (!shouldBe && isInLayer) {
      column.replaceWith(panel);
    }
  };

  // a turned phone can be too wide for it
  addEventListener("resize", put, { signal });
  signal.addEventListener("abort", () => {
    isSheet = false;
    put();
  });
  return (isOpen: boolean) => {
    isSheet = isOpen;
    put();
  };
}
