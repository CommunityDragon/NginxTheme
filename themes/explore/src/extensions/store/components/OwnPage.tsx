// The page of its own an added extension may have (#/ext/<id>): its name, and what it draws
// in its "view" place. Says so when the extension is not added, is off or was stopped.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { Kit } from "../kit/Kit";
import { mayRunHere } from "../sandbox/page-facts";
import { isFollowing, sessionOf } from "../sandbox/running";
import { added } from "../state/added";
import { storePageUrl } from "../state/address";
import { textIn } from "../state/entry";
import { ExtensionIcon } from "./ExtensionIcon";
import { TestMark } from "./TestMark";

export interface OwnPageProps {
  ext: PageExt;
  id: string;
}

export const OwnPage: FunctionComponent<OwnPageProps> = ({ ext, id }) => {
  const { t } = ext;
  const session = sessionOf(id);
  const isRunning = session !== undefined && session.state.value !== "stopped";
  if (!isFollowing.value && mayRunHere(ext.CD)) {
    return <div class="own-page__content" aria-busy="true" />;
  }
  if (!isRunning) {
    const problem = added.value[id] || session ? "ownPage.off" : "ownPage.notAdded";
    return (
      <div class="own-page__notice">
        <p>{t(problem)}</p>
        <a class="btn primary" href={storePageUrl({ id })}>
          {t("ownPage.open")}
        </a>
      </div>
    );
  }

  const { entry, host } = session;
  const nodes = session.treeOf("view").value;
  return (
    <>
      <header class="own-page__header">
        <ExtensionIcon entry={entry} host={host} size={32} />
        <h2>{textIn(entry.name)}</h2>
        <TestMark ext={ext} session={session} />
        <a class="toolbar-button" href={storePageUrl({ id })}>
          {t("aboutThis")}
        </a>
      </header>
      <div class="kit own-page__content" aria-busy={nodes === undefined}>
        <Kit nodes={nodes ?? []} session={session} />
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  OwnPage.displayName = "OwnPage";
}
