// The whole page where it is over another one (state/over-page.ts): what a page of its own has in the site's frame.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { FindSide } from "./FindSide";
import { FindView, type FindViewProps } from "./FindView";

/** the name of the page, the games beside it, and the page */
export const OverPage: FunctionComponent<FindViewProps> = (props) => (
  <div class="wrap">
    <header class="find-page__head">
      <h1 tabIndex={-1}>{siteText("tools.find")}</h1>
      <p>{siteText("views.find")}</p>
    </header>
    <div class="find-page__columns">
      <aside>
        <FindSide {...props} />
      </aside>
      <section class="numbers list-view list-pages find">
        <FindView {...props} />
      </section>
    </div>
  </div>
);

if (import.meta.env.MODE === "development") {
  OverPage.displayName = "OverPage";
}
