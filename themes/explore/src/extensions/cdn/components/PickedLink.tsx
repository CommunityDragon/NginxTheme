// The link that is picked on the page of a thing: its address with the button that copies it, and under it what
// it leads to.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { FilterSelect } from "../../../components/FilterSelect";
import type { Translate } from "../../../lib/dict";
import { fileUrl } from "../../../lib/version-pictures";
import type { ShortLinksState } from "../state/short-links";
import type { ThingLink } from "../state/thing-links";
import { CopyLink } from "./CopyLink";
import { LinkActions } from "./LinkActions";
import { LinkPreview } from "./LinkPreview";
import { LinkText, languageChoices } from "./LinkText";
import { tileNames } from "./words";

/** PickedLink's props */
export interface PickedLinkProps {
  t: Translate;
  state: ShortLinksState;
  /** none while the page is on its way */
  one?: ThingLink;
}

/** as high for every link of a thing */
export const PickedLink: FunctionComponent<PickedLinkProps> = ({ t, state, one }) => {
  const [size, setSize] = useState({ key: "", text: "" });
  const { isSmall } = state.facts.kinds[state.picks.value.kind];
  const look = isSmall ? "picked-link is-small" : "picked-link";
  if (!one) {
    return <section class={look} aria-busy="true" />;
  }

  const url = state.urlOfLink(one);
  const { title, about } = tileNames(t, one);
  const facts = [size.key === url ? size.text : "", one.link.ending.toUpperCase()];
  return (
    <section class={look}>
      <LinkText t={t} state={state} one={one} />
      <div class="picked-link__buttons">
        <CopyLink t={t} text={url} class="btn primary" isNext={state.isTyped.value}>
          {t("copy")}
        </CopyLink>
        <LinkActions t={t} state={state} one={one} class="btn" isNamed />
        {one.link.languages.length > 1 && <FilterSelect {...languageChoices(t, state, one)} />}
      </div>
      <LinkPreview t={t} state={state} one={one} onSize={(text) => setSize({ key: url, text })} />
      <p class="picked-link__about">
        <b>{title}</b>
        {about && <span>{about}</span>}
        <span class="num">{facts.filter(Boolean).join(" · ")}</span>
        {one.file && <a href={folderUrl(state.version, one.file)}>{t("folder")}</a>}
      </p>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  PickedLink.displayName = "PickedLink";
}

/** the folder of the file, with the file picked */
function folderUrl(version: string, file: string) {
  const end = file.lastIndexOf("/") + 1;
  return `${fileUrl(version, file.slice(0, end))}#f=${encodeURIComponent(file.slice(end))}`;
}
