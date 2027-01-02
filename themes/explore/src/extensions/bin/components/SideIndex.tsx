// The side index: the file and its folder, then the objects grouped by type.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { isHash, shortName } from "../state/data";

/** SideIndex's props */
export interface SideIndexProps {
  /** the extension's strings */
  t: Translate;
  /** the .bin's file name */
  file: string;
  /** the .bin's URL */
  bin: string;
  /** its size as the listing shows it, "" when it is not listed */
  size: string;
  /** the last two folders of the path */
  folder: string;
  folderUrl: string;
  /** how many objects the file has */
  total: number;
  /** type -> the keys of its objects */
  types: Map<string, string[]>;
  /** the type picked, "" for all; its first objects are listed under it */
  type: string;
}

/** the side index: the file, then its objects grouped by type (biggest first). A click on a type
 *  (data-t) or an object (data-k) is handled on the box */
export const SideIndex: FunctionComponent<SideIndexProps> = (props) => {
  const { t, type } = props;
  const groups = [...props.types].sort((a, b) => b[1].length - a[1].length);
  return (
    <>
      <div class="side-list__heading">{t("file")}</div>
      <a class="side-list__item" href={props.bin} download="">
        <Icon name="bin" />
        <span class="side-list__text">{props.file}</span>
        <span class="v">{props.size || null}</span>
      </a>
      <a class="side-list__item" href={props.folderUrl}>
        <Icon name="folder" class="folder-icon" />
        <span class="side-list__text">{props.folder || null}</span>
      </a>
      <div class="side-list__heading">
        {t("byType")}
        <span class="num">{props.total}</span>
      </div>
      <button type="button" class={type ? "side-list__item" : "side-list__item on"} data-t="">
        {t("all")}
        <span class="v num">{props.total}</span>
      </button>
      {groups.map(([groupType, keys]) => (
        <div class="bin-type-group">
          <button
            type="button"
            class={type === groupType ? "side-list__item on" : "side-list__item"}
            data-t={groupType}
          >
            <span
              class={isHash(groupType) ? "side-list__text bin-type-group__hash" : "side-list__text"}
            >
              {groupType || null}
            </span>
            <span class="v num">{keys.length}</span>
          </button>
          {type === groupType ? (
            <div class="bin-type-group__objects">
              {keys.slice(0, 12).map((key) => (
                <button type="button" class="side-list__item" data-k={key}>
                  <span class="side-list__text">{shortName(key)}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SideIndex.displayName = "SideIndex";
}
