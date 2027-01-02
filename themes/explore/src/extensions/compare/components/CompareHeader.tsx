// The file's name, the two patches to pick, and a filter for the differences.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { sizeText } from "../../../lib/rows";
import type { Compare } from "../state/compare";
import { kindOf, readableOf } from "../state/kinds";

/** CompareHeader's props */
export interface CompareHeaderProps {
  t: Translate;
  compare: Compare;
}

/** the older patch on the left, as the differences read */
export const CompareHeader: FunctionComponent<CompareHeaderProps> = ({ t, compare }) => {
  const { file, before, after, versions, comparison, filter, urlIn } = compare;
  const { sizes, total = 0 } = comparison.value ?? {};
  const isReadable = file.value && kindOf(readableOf(file.value)) !== "bytes";

  return (
    <header class="compare-header">
      <div class="compare-header__names">
        <h2>{file.value ? <a href={urlIn(after.value)}>{file.value}</a> : t("title")}</h2>
        <p class="num">{total > 0 && t("differences", { n: total })}</p>
      </div>
      {isReadable && (
        <label class="view-frame__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            autocapitalize="off"
            autoCorrect="off"
            value={filter.value}
            placeholder={t("filter")}
            aria-label={t("filter")}
            onInput={(e) => {
              filter.value = e.currentTarget.value;
            }}
          />
          <kbd>/</kbd>
        </label>
      )}
      <div class="compare-versions">
        <VersionSelect
          label={t("before")}
          versions={versions.value.filter((version) => version !== after.value)}
          picked={before.value}
          size={sizes?.before}
          onPick={compare.pickBefore}
        />
        <Icon name="right" class="sm" />
        <VersionSelect
          label={t("after")}
          versions={versions.value.filter((version) => version !== before.value)}
          picked={after.value}
          size={sizes?.after}
          onPick={compare.pickAfter}
        />
      </div>
    </header>
  );
};

if (import.meta.env.MODE === "development") {
  CompareHeader.displayName = "CompareHeader";
}

/** VersionSelect's props */
interface VersionSelectProps {
  label: string;
  versions: string[];
  picked: string;
  /** of the file in this version, in bytes */
  size?: number;
  onPick: (version: string) => void;
}

/** a version with the file's size, and the browser's own list over it */
function VersionSelect({ label, versions, picked, size, onPick }: VersionSelectProps) {
  return (
    <span class="compare-version">
      <b>{versionName(picked)}</b>
      <span class="num">{size !== undefined && window.CD.formatSize(sizeText(size))}</span>
      <Icon name="down" class="sm" />
      <select aria-label={label} value={picked} onChange={(e) => onPick(e.currentTarget.value)}>
        {versions.map((version) => (
          <option key={version} value={version}>
            {versionName(version)}
          </option>
        ))}
      </select>
    </span>
  );
}

const versionName = (version: string) => (version === "pbe" ? "PBE" : version);
