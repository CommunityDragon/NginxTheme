// The selected file's preview: an image, audio, video, text or a .bin's count.
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
import type { Preview } from "../state/preview";

/** FilePreview's props */
export interface FilePreviewProps {
  /** the file's kind (lib/rows.ts kind) */
  kind: string;
  /** its raw URL */
  url: string;
  /** the folder holds icons: an image is drawn small, with room around it */
  icons: boolean;
  /** it has a text preview: a text file, or a .bin with its .bin.json */
  text: boolean;
  /** that preview, once it is in; null when it could not be loaded */
  loaded?: Preview | null;
  /** the UI language, for the object count */
  lang: string;
}

// a text preview keeps one box from the empty <pre> to the text, which replaces it in place (its
// class cleared, so it fades in: details.css)
const textPreview = (loaded: Preview | null | undefined, lang: string) =>
  loaded === undefined ? (
    <pre class="is-loading" />
  ) : loaded === null ? (
    <div class="box tall">{t("details.nopv")}</div>
  ) : "count" in loaded ? (
    <div class="box tall">
      <b class="num">{loaded.count.toLocaleString(lang)}</b>
      {tn("details.objectsN", loaded.count)}
    </div>
  ) : (
    // the highlighter's markup escapes the file's text
    <pre class="" dangerouslySetInnerHTML={{ __html: loaded.html }} />
  );

/** the selected file's preview box */
export const FilePreview: FunctionComponent<FilePreviewProps> = ({
  kind,
  url,
  icons,
  text,
  loaded,
  lang,
}) => (
  <div class={kind === "image" && icons ? "file-preview file-preview--icon" : "file-preview"}>
    {kind === "image" ? (
      <img alt="" decoding="async" src={url} />
    ) : kind === "audio" ? (
      // biome-ignore lint/a11y/useMediaCaption: a preview of a game file, which has no captions
      <audio controls preload="none" src={url} />
    ) : kind === "video" ? (
      // biome-ignore lint/a11y/useMediaCaption: as above
      <video controls preload="metadata" src={url} />
    ) : text ? (
      textPreview(loaded, lang)
    ) : (
      <div class="box">{t("details.nopv")}</div>
    )}
  </div>
);

if (import.meta.env.MODE === "development") FilePreview.displayName = "FilePreview";
