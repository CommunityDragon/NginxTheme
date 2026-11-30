import type { FunctionComponent } from "preact";
import { Icon } from "../../../../components/icon";
import type { Translate } from "../../../../lib/dict";
import { assetsOf, type BinFile, type BinObject, isHash, short } from "../../state/data";

export interface Props {
  /** the extension's strings */
  t: Translate;
  /** the selected object's key */
  name: string;
  /** the selected object */
  object: BinObject;
  /** the whole file, for its totals */
  bin: BinFile;
  /** the .bin's file name */
  file: string;
  /** the .bin's URL */
  binUrl: string;
  /** the .bin.json's URL */
  jsonUrl: string;
  /** the raw URL of an asset path */
  rawOf: (path: string) => string;
}

/** the details card: the selected object, the assets it uses, the file's totals and downloads */
export const ObjectDetails: FunctionComponent<Props> = ({ t, name, object, bin, ...p }) => {
  const as = assetsOf(object);
  const n = Object.keys(object).filter((x) => !x.startsWith("__")).length;
  // an object without a type reads as one ("Object with 3 fields."), not " with 3 fields."
  const ty = String(object.__type ?? "");
  const sub = ty ? t("fields", { type: ty, n }) : t("fieldsNoType", { n });
  const hashed = bin.all.filter(([x]) => isHash(x)).length;
  const copyButton = () => (
    <button type="button" class="iconbtn" data-copy={name} aria-label={t("copyPath")}>
      <Icon name="copy" class="sm" />
    </button>
  );
  return (
    <>
      <div class="details-bar">
        <span class="details-bar__title">{t("object")}</span>
        {copyButton()}
      </div>
      <div class="details-body">
        <h3 style="margin-top:6px">{short(name)}</h3>
        <div class="sub">{sub}</div>
        <h4>{t("path")}</h4>
        <div class="details-url">
          <span class="details-url__text" title={name}>
            <bdi>{name}</bdi>
          </span>
          {copyButton()}
        </div>
        {as.size ? (
          <>
            <h4>{t("assets")}</h4>
            <div class="bin-assets">
              {[...as].map((a) => {
                const r = p.rawOf(a);
                return (
                  <a href={r} target="_blank" rel="noopener" title={r}>
                    <img loading="lazy" src={r} alt="" />
                  </a>
                );
              })}
            </div>
            <p class="hint">{t("hint")}</p>
          </>
        ) : null}
        <h4>{t("thisFile")}</h4>
        <dl class="details-facts num">
          <dt>{t("objects")}</dt>
          <dd>{t("inTypes", { n: bin.all.length, t: bin.types.size }, bin.types.size)}</dd>
          <dt>{t("unnamed")}</dt>
          <dd>{t("hashed", { n: hashed })}</dd>
          <dt>{t("links")}</dt>
          <dd>{bin.linked ? t("linksN", { n: bin.linked }) : t("noLinks")}</dd>
        </dl>
        <div class="details-actions" style="margin-top:18px">
          <a class="btn" href={p.binUrl} download="">
            <Icon name="download" class="sm" />
            {p.file}
          </a>
          <a class="btn" href={p.jsonUrl} download="">
            <Icon name="download" class="sm" />
            {`${p.file}.json`}
          </a>
        </div>
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") ObjectDetails.displayName = "ObjectDetails";
