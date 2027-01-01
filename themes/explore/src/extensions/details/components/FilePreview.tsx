// The selected file's preview: an image, audio, video, a font's letters, text, a .bin's count, or a
// way into its viewer.
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../api";
import type { FileActionLink } from "../state/file-actions";
import type { Preview } from "../state/preview";
import { FontSample } from "./FontSample";
import { PanelIcon } from "./PanelIcon";

/** FilePreview's props */
export interface FilePreviewProps {
  /** the file's kind (lib/rows.ts kind) */
  kind: string;
  /** its raw URL */
  url: string;
  /** the raw URL of what a browser plays for a sound, undefined when there is nothing it can play */
  sound?: string;
  /** the folder holds icons: an image is drawn small, with room around it */
  icons: boolean;
  /** it has a text preview: a text file, or a .bin with its .bin.json */
  text: boolean;
  /** that preview, once it is in; null when it could not be loaded */
  loaded?: Preview | null;
  /** another extension's viewer for it, which a file without a preview of its own links to */
  viewer?: FileActionLink;
  /** the UI language, for the object count */
  lang: string;
}

/** the selected file's preview box */
export const FilePreview: FunctionComponent<FilePreviewProps> = (props) => (
  <div
    class={
      props.kind === "image" && props.icons ? "file-preview file-preview--icon" : "file-preview"
    }
  >
    {previewContent(props)}
  </div>
);

/** what the box shows for the file's kind */
function previewContent({ kind, url, sound, text, loaded, viewer, lang }: FilePreviewProps) {
  if (kind === "image") {
    return <img alt="" decoding="async" src={url} />;
  }

  if (kind === "audio" && sound) {
    // biome-ignore lint/a11y/useMediaCaption: a preview of a game file, which has no captions
    return <audio controls preload="none" src={sound} />;
  }
  if (kind === "video") {
    // biome-ignore lint/a11y/useMediaCaption: as above
    return <video controls preload="metadata" src={url} />;
  }
  if (kind === "font") {
    return <FontSample url={url} />;
  }

  if (text) {
    return textPreview(loaded, lang);
  }
  if (viewer) {
    // Tab goes to the button under it, which is the same link
    return (
      <a class="file-preview__viewer" href={viewer.href} tabIndex={-1} aria-label={viewer.label}>
        <PanelIcon name={viewer.icon} small={false} />
      </a>
    );
  }

  return <div class="box">{t("details.nopv")}</div>;
}

// a text preview keeps one box from the empty <pre> to the text, which replaces it in place (its
// class cleared, so it fades in: details.css)
function textPreview(loaded: Preview | null | undefined, lang: string) {
  if (loaded === undefined) {
    return <pre class="is-loading" />;
  }
  if (loaded === null) {
    return <div class="box tall">{t("details.nopv")}</div>;
  }
  if ("count" in loaded) {
    return (
      <div class="box tall">
        <b class="num">{loaded.count.toLocaleString(lang)}</b>
        {tn("details.objectsN", loaded.count)}
      </div>
    );
  }
  // the highlighter's markup escapes the file's text
  return <pre class="" dangerouslySetInnerHTML={{ __html: loaded.html }} />;
}

if (import.meta.env.MODE === "development") {
  FilePreview.displayName = "FilePreview";
}
