// The details card for the selected object: its path, assets, the file's totals and downloads.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { assetsOf, type BinFile, type BinObject, isHash, shortName } from "../state/data";

/** ObjectDetails's props */
export interface ObjectDetailsProps {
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
export const ObjectDetails: FunctionComponent<ObjectDetailsProps> = ({
  t,
  name,
  object,
  bin,
  ...rest
}) => {
  const assets = assetsOf(object);
  const fieldCount = Object.keys(object).filter((field) => !field.startsWith("__")).length;
  // an object without a type reads as one ("Object with 3 fields."), not " with 3 fields."
  const type = String(object.__type ?? "");
  const subtitle = type
    ? t("fields", { type: type, n: fieldCount })
    : t("fieldsNoType", { n: fieldCount });
  const hashed = bin.all.filter(([key]) => isHash(key)).length;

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
        <h3 style="margin-top:6px">{shortName(name)}</h3>
        <div class="sub">{subtitle}</div>
        <h4>{t("path")}</h4>
        <div class="details-url">
          <span class="details-url__text" title={name}>
            <bdi>{name}</bdi>
          </span>
          {copyButton()}
        </div>
        {assets.size ? (
          <>
            <h4>{t("assets")}</h4>
            <div class="bin-assets">
              {[...assets].map((asset) => {
                const url = rest.rawOf(asset);
                return (
                  <a href={url} target="_blank" rel="noopener" title={url}>
                    <img loading="lazy" src={url} alt="" />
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
          <a class="btn" href={rest.binUrl} download="">
            <Icon name="download" class="sm" />
            {rest.file}
          </a>
          <a class="btn" href={rest.jsonUrl} download="">
            <Icon name="download" class="sm" />
            {`${rest.file}.json`}
          </a>
        </div>
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ObjectDetails.displayName = "ObjectDetails";
}
