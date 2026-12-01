// The docs article: "How raw is organised".
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { breakAfter, rawHtml } from "../../../lib/markup";
import { EXTERNAL, HASHES, SAMPLE, SOURCE } from "../state/links";
import { ChannelTable } from "./ChannelTable";

/** Article's props */
export interface ArticleProps {
  /** the extension's strings */
  t: Translate;
  /** the BIN viewer on a champion's .bin, in the current patch */
  binViewer: string;
}

const NEW_TAB = ' target="_blank" rel="noopener"';

// {a}text{/a} -> a link (the strings are ours, so their markup is trusted)
const linked = (text: string, href: string, attributes = "") =>
  rawHtml(
    text
      .replace("{a}", `<a class="doc__link" href="${href}"${attributes}>`)
      .replace("{/a}", "</a>"),
  );

/** "How raw is organised": the article itself (the side index's sections are its h2 ids) */
export const Article: FunctionComponent<ArticleProps> = ({ t, binViewer }) => (
  <>
    <div class="doc__kicker">{t("start")}</div>
    <h1>{t("layout")}</h1>
    <p>{t("lead")}</p>
    <h2 id="channels">{t("h_channels")}</h2>
    <p>{t("channels")}</p>
    <ChannelTable t={t} />
    <pre>
      <code>{breakAfter(SAMPLE, /\/(?!\/)/g)}</code>
      <button type="button" class="iconbtn" data-copy={SAMPLE} aria-label={t("copy")}>
        <Icon name="copy" class="sm" />
      </button>
    </pre>
    <h2 id="folders">{t("h_folders")}</h2>
    <ul>
      <li {...rawHtml(t("game"))} />
      <li {...rawHtml(t("plugins"))} />
      <li {...rawHtml(t("cdragon"))} />
    </ul>
    <h2 id="hashed">{t("hashes")}</h2>
    <p {...rawHtml(t("hashed"))} />
    <blockquote>
      <p class="doc__tip">
        <Icon name="info" />
        {t("tip")}
      </p>
      <p {...linked(t("tipP"), HASHES, NEW_TAB)} />
    </blockquote>
    <h2 id="bins">{t("bins")}</h2>
    <p {...linked(t("binsP"), binViewer)} />
    <div class="doc__footer">
      <a href={SOURCE} {...EXTERNAL}>
        <Icon name="ext" class="sm" />
        {t("edit")}
      </a>
    </div>
    <nav class="doc__pager" aria-label={t("pages")}>
      <a href={binViewer}>
        <span>{t("prev")}</span>
        <b>{t("binviewer")}</b>
      </a>
      <a href="?view=cdn">
        <span>{t("next")}</span>
        <b>{t("cdn")}</b>
      </a>
    </nav>
  </>
);

if (import.meta.env.MODE === "development") {
  Article.displayName = "Article";
}
