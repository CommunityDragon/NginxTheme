// The panel's body for a selected file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../api";
import type { FileActionLink } from "../state/file-actions";
import { CopyButton } from "./CopyButton";
import { FileActions } from "./FileActions";
import { PanelIcon } from "./PanelIcon";
import { UrlText } from "./UrlText";

/** FileBody's props */
export interface FileBodyProps {
  /** the file's name */
  name: string;
  /** its raw URL */
  url: string;
  /** its type, size and age, as a sentence */
  summary: string;
  /** its size, as shown */
  size: string;
  /** its modified date and time, as shown */
  modified: string;
  /** another extension's action for it */
  action?: FileActionLink;
  /** another one, under the buttons */
  extra?: FileActionLink;
  /** its cdn.communitydragon.org URL; "" when it has none */
  cdn: string;
  /** its preview box (FilePreview) */
  preview: ComponentChildren;
  /** its link block (LinkBlock) */
  link: ComponentChildren;
}

/** the selected file: preview, name, buttons, links and facts */
export const FileBody: FunctionComponent<FileBodyProps> = (props) => {
  return (
    <>
      {props.preview}
      <h3>{breakableName(props.name)}</h3>
      <div class="sub num">{props.summary}</div>
      <FileActions url={props.url} action={props.action} />
      {props.extra && (
        <a class="details-extra" href={props.extra.href}>
          <PanelIcon name={props.extra.icon} />
          {props.extra.label}
        </a>
      )}
      {props.cdn ? (
        <>
          <h4>{t("details.cdn")}</h4>
          <div class="details-cdn">
            <PanelIcon name="globe" />
            <UrlText url={props.cdn} keepHost />
            <CopyButton url={props.cdn} />
          </div>
        </>
      ) : null}
      {props.link}
      <h4>{t("details.details")}</h4>
      <dl class="details-facts num">
        <dt>{t("fileExplorer.size")}</dt>
        <dd>{props.size}</dd>
        <dt>{t("fileExplorer.modified")}</dt>
        <dd>{props.modified}</dd>
      </dl>
    </>
  );
};

// the name may break before each dot, never inside the extension
function breakableName(name: string) {
  return name.split(".").flatMap((part, i) => {
    if (i > 0) {
      return [<wbr />, `.${part}`];
    }
    return part ? [part] : [];
  });
}

if (import.meta.env.MODE === "development") {
  FileBody.displayName = "FileBody";
}
