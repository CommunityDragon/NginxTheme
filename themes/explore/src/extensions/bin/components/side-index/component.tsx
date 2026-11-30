import type { FunctionComponent } from "preact";
import { Icon } from "../../../../components/icon";
import type { Translate } from "../../../../lib/dict";
import { isHash, short } from "../../state/data";

export interface Props {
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
  /** how many objects the file has */
  total: number;
  /** type -> the keys of its objects */
  types: Map<string, string[]>;
  /** the type picked, "" for all; its first objects are listed under it */
  type: string;
}

/** the side index: the file, then its objects grouped by type (biggest first). A click on a type
 *  (data-t) or an object (data-k) is handled on the box */
export const SideIndex: FunctionComponent<Props> = (p) => {
  const { t, type } = p;
  const groups = [...p.types].sort((a, b) => b[1].length - a[1].length);
  return (
    <>
      <div class="sh">{t("file")}</div>
      <a class="si" href={p.bin} download="">
        <Icon name="bin" />
        <span class="t">{p.file}</span>
        <span class="v">{p.size || null}</span>
      </a>
      <a class="si" href="./">
        <Icon name="folder" class="fo" />
        <span class="t">{p.folder || null}</span>
      </a>
      <div class="sh">
        {t("byType")}
        <span class="num">{p.total}</span>
      </div>
      <button type="button" class={type ? "si" : "si on"} data-t="">
        {t("all")}
        <span class="v num">{p.total}</span>
      </button>
      {groups.map(([ty, ks]) => (
        <div class="bin-type-group">
          <button type="button" class={type === ty ? "si on" : "si"} data-t={ty}>
            <span class={isHash(ty) ? "t bin-type-group__hash" : "t"}>{ty || null}</span>
            <span class="v num">{ks.length}</span>
          </button>
          {type === ty ? (
            <div class="bin-type-group__objects">
              {ks.slice(0, 12).map((k) => (
                <button type="button" class="si" data-k={k}>
                  <span class="t">{short(k)}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") SideIndex.displayName = "SideIndex";
