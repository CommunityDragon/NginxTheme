// Augments with their texts, to read without opening each.
import type { FunctionComponent } from "preact";
import { type Augment, textLang } from "../state/files";
import { pictureOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";
import { lookOf } from "./signs";

/** AugmentList's props */
export interface AugmentListProps {
  state: SetState;
  title: string;
  augments: Augment[];
}

/** nothing when there are none */
export const AugmentList: FunctionComponent<AugmentListProps> = ({ state, title, augments }) => {
  if (augments.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {title}
        <span class="num">{augments.length}</span>
      </h3>
      <div class="augment-list">
        {augments.map(({ key, name, icon, tier, description }) => (
          <PageLink key={key} state={state} to={{ kind: "augments", key }} lang={textLang}>
            <img
              src={pictureOf(state.version, icon)}
              alt=""
              width={44}
              height={44}
              loading="lazy"
              class={lookOf("augments", tier)}
            />
            <span>
              <b>{name}</b>
              <span>{description}</span>
            </span>
          </PageLink>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  AugmentList.displayName = "AugmentList";
}
