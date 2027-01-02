// The page itself: the search field and the cards, or the part the address names: one extension,
// the added ones, developer mode.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { Icon } from "../../../components/Icon";
import { goByClick, openPart, storePageUrl } from "../state/address";
import { available, hasFailed, matching, query, registry } from "../state/catalogue";
import { SUBMIT_URL } from "../state/hosts";
import { AddedList } from "./AddedList";
import { Card, CardPlaceholder } from "./Card";
import { DevMode } from "./DevMode";
import { ExtensionPage } from "./ExtensionPage";
import { Failed } from "./Failed";
import { parts } from "./parts";

export interface StorePageProps {
  ext: PageExt;
}

/** cards drawn while the list is on its way */
const PLACEHOLDERS = ["one", "two", "three", "four", "five", "six"];

export const StorePage: FunctionComponent<StorePageProps> = ({ ext }) => {
  const { id, show } = openPart.value;
  if (id) {
    return <ExtensionPage key={id} ext={ext} id={id} />;
  }
  return (
    <>
      <PartLinks ext={ext} />
      {show === "added" && <AddedList ext={ext} />}
      {show === "dev" && <DevMode ext={ext} />}
      {!show && <Browse ext={ext} />}
    </>
  );
};

/** the side column's links in a row, for screens without that column */
const PartLinks: FunctionComponent<StorePageProps> = ({ ext }) => (
  <nav class="store-parts" aria-label={ext.t("title")} ref={showOpenLink}>
    {parts(ext.t).map(({ address, text, isOpen }) => (
      <a
        key={text}
        class={isOpen ? "on" : ""}
        aria-current={isOpen ? "page" : undefined}
        href={storePageUrl(address)}
        onClick={goByClick(address)}
      >
        {text}
      </a>
    ))}
  </nav>
);

/** scrolls the row, not the page, to the open part's link */
function showOpenLink(row: HTMLElement | null) {
  const link = row?.querySelector<HTMLElement>("[aria-current]");
  if (row && link) {
    row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
  }
}

/** the search field and the extensions that match, of the open kind or of all */
const Browse: FunctionComponent<StorePageProps> = ({ ext }) => {
  const { t } = ext;
  const { category } = openPart.value;
  const ofKind = available.value.filter((entry) => !category || entry.category === category);
  const found = matching(ofKind, query.value);

  return (
    <>
      <label class="filter lg store-search">
        <Icon name="search" />
        <input
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          autocapitalize="off"
          autoCorrect="off"
          spellcheck={false}
          placeholder={t("search")}
          aria-label={t("search")}
          value={query.value}
          onInput={(event) => {
            query.value = event.currentTarget.value;
          }}
        />
        <kbd>/</kbd>
      </label>
      {hasFailed.value && <Failed ext={ext} />}
      {registry.value === null && !hasFailed.value && (
        <div class="store-cards" aria-busy="true">
          {PLACEHOLDERS.map((name) => (
            <CardPlaceholder key={name} />
          ))}
        </div>
      )}
      {registry.value !== null && (
        <div class="store-cards">
          {found.map((entry) => (
            <Card key={entry.id} ext={ext} entry={entry} />
          ))}
        </div>
      )}
      {registry.value !== null && found.length === 0 && (
        <div class="store-empty" role="status">
          <p>{t("none", { q: query.value.trim() })}</p>
          <button
            type="button"
            class="btn"
            onClick={() => {
              query.value = "";
            }}
          >
            {t("clear")}
          </button>
        </div>
      )}
      {SUBMIT_URL && (
        <p class="hint">
          <a class="text-link" href={SUBMIT_URL}>
            {t("submit")}
          </a>
        </p>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  StorePage.displayName = "StorePage";
  PartLinks.displayName = "PartLinks";
  Browse.displayName = "Browse";
}
