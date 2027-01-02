// One thing of a view with lists, in a sheet over its list: the way to the one before and the one after it is in the
// sheet's bar. Its styles are in styles/tearsheet.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../api";
import type { ThingSteps } from "../lib/thing-steps";
import { toList } from "../lib/view-pages";
import { Icon } from "./Icon";
import { Tearsheet } from "./Tearsheet";

/** ThingSheet's props */
export interface ThingSheetProps {
  /** another one for each page of the sheet, which slide from one to the next; "" while there is none */
  page: string;
  onClose: () => void;
  /** to the things beside it in the list (lib/thing-steps) */
  steps: ThingSteps;
  /** what the list is called that the thing is from, which a press on it leads to */
  name: string;
  /** in the bar too */
  tools?: ComponentChildren;
  /** under it, always in sight */
  footer?: ComponentChildren;
  children: ComponentChildren;
}

/** its insides are drawn only while it is open */
export const ThingSheet: FunctionComponent<ThingSheetProps> = (props) => {
  const { page, onClose, steps, name, tools, footer, children } = props;
  return (
    <Tearsheet
      label={name}
      isOpen={page !== ""}
      onClose={onClose}
      footer={footer}
      bar={
        <>
          <h2>
            <button type="button" class="tearsheet__list" onClick={() => toList(onClose)}>
              <Icon name="right" class="sm" />
              <span>{name}</span>
            </button>
          </h2>
          <div class="tearsheet__tools">
            {tools}
            <Step title={t("sheet.before")} onStep={steps.toBefore} look="is-before" />
            <Step title={t("sheet.after")} onStep={steps.toAfter} />
          </div>
        </>
      }
    >
      <div key={page} class="view-page">
        {children}
      </div>
    </Tearsheet>
  );
};

if (import.meta.env.MODE === "development") {
  ThingSheet.displayName = "ThingSheet";
}

/** it stands there at the ends of the list too, and for a thing that is not in it */
function Step({ title, onStep, look = "" }: { title: string; onStep?: () => void; look?: string }) {
  return (
    <button
      type="button"
      class={`iconbtn ${look}`}
      aria-label={title}
      title={title}
      disabled={!onStep}
      onClick={onStep}
    >
      <Icon name="right" />
    </button>
  );
}
