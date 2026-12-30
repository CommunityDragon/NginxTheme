// One link of a thing: what it leads to, small, and the buttons to copy, open and save it.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { ShortLinksState } from "../state/short-links";
import type { ThingLink } from "../state/thing-links";
import { CopyLink } from "./CopyLink";
import { LinkActions } from "./LinkActions";
import { SoundButton } from "./SoundButton";
import { langOf } from "./things";
import { tileNames } from "./words";

/** LinkTile's props */
export interface LinkTileProps {
  t: Translate;
  state: ShortLinksState;
  one: ThingLink;
  /** it is large on the page now */
  isPicked: boolean;
  /** shows it large */
  onPick: () => void;
}

/** the picture and the name lead to the large one */
export const LinkTile: FunctionComponent<LinkTileProps> = (props) => {
  const { t, state, one, isPicked, onPick } = props;
  const { title, about } = tileNames(t, one);
  // the names of abilities and levels are the game's
  const lang = one.about ? langOf(state) : undefined;
  return (
    <article class={isPicked ? "link-tile is-picked" : "link-tile"}>
      <div class={`link-tile__preview is-${one.link.type}`}>
        <Preview {...props} title={title} />
      </div>
      <button type="button" class="link-tile__name" aria-pressed={isPicked} onClick={onPick}>
        <b lang={lang}>{title}</b>
        <span>{about || one.link.ending.toUpperCase()}</span>
      </button>
      <div class="link-tile__buttons">
        <CopyLink
          t={t}
          text={state.urlOfLink(one)}
          class="chip"
          label={t("copy_named", { name: title })}
        >
          {t("copy")}
        </CopyLink>
        <LinkActions t={t} state={state} one={one} class="chip" />
      </div>
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  LinkTile.displayName = "LinkTile";
}

function Preview({ t, state, one, title }: LinkTileProps & { title: string }) {
  switch (one.link.type) {
    case "picture":
      return (
        <img
          src={pictureOf(state.version, one.file, 320) ?? state.urlOfLink(one)}
          alt=""
          loading="lazy"
          decoding="async"
        />
      );
    case "sound":
      return <SoundButton url={state.urlOfLink(one)} label={t("play_named", { name: title })} />;
    default:
      return <Icon name={one.link.type === "model" ? "cube" : "braces"} />;
  }
}
