// What a page is about: the picture, the name, which opens the list of all, and its file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import { SoundsLink } from "../../../components/SoundsLink";
import { ThingHeader } from "../../../components/ThingHeader";
import type { Translate } from "../../../lib/dict";
import { fileOf } from "../../../lib/file-library";
import { pictureOf } from "../../../lib/version-pictures";
import { type Kind, PARAMETERS, type ThingKind } from "../state/address";
import type { CardsState } from "../state/cards";
import type { Thing } from "../state/files";
import { langOf } from "../state/names";
import { isRoundIcon } from "../state/pictures";
import { hasSounds, soundsOf } from "../state/sounds";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: CardsState;
  /** a line under the name */
  subtitle?: ComponentChildren;
  /** more links, before the one to the file */
  children?: ComponentChildren;
}

/** the browser's own list gets slow with hundreds of names: the side column has these */
const LONG_LISTS: Kind[] = ["cards", "powers", "icons"];

const iconOf = (thing: Thing) => ("icon" in thing ? thing.icon : thing.picture);

/** as high before the lists are there; the names are those of the side column */
export const PageHeader: FunctionComponent<PageHeaderProps> = (props) => {
  const { t, state, subtitle, children } = props;
  const { kind, key } = state.picks.value;
  const thing = state.thing.value;
  const icon = thing ? iconOf(thing) : null;
  const found = state.found.value.map((one) => one.thing);
  // a filter that leaves out the thing itself would leave the list without it
  const listed = !thing || found.includes(thing) ? found : [thing, ...found];
  const isCircle = kind === "icons" || (thing && "icon" in thing && isRoundIcon(icon));

  return (
    <ThingHeader
      icon={pictureOf(state.version, icon, 80)}
      look={isCircle ? "is-circle" : undefined}
      label={t(kind)}
      name={thing && (thing.name || thing.id)}
      lang={thing && langOf(state, thing.name)}
      picked={thing?.id ?? ""}
      rows={
        LONG_LISTS.includes(kind)
          ? undefined
          : listed.map(({ id, name }) => ({ key: id, name: name || id }))
      }
      onPick={(picked) => state.pick({ kind, key: picked })}
      subtitle={subtitle}
    >
      {children}
      {hasSounds(kind) && (
        <SoundsLink
          version={state.version}
          find={thing && ((lists) => soundsOf(state.version, lists, kind, thing))}
          text={siteText("tools.sounds_val")}
        />
      )}
      <ShortLinksChip version={state.version} kind={PARAMETERS[kind as ThingKind]} id={key} />
      <a class="chip" href={fileOf(state.version, kind, state.locale.value)} title={t("file")}>
        JSON
      </a>
    </ThingHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}
