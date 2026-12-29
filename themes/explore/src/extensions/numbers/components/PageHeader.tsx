// Whose numbers these are: the picture, the name, which opens the list of all, and what else there is.
import type { ComponentChildren, FunctionComponent } from "preact";
import { TitleSelect } from "../../../components/TitleSelect";
import type { Translate } from "../../../lib/dict";
import { rowsOf } from "../state/lists";
import type { NumbersState } from "../state/numbers";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: NumbersState;
  /** a line under the name */
  subtitle?: ComponentChildren;
  /** links on the right */
  children?: ComponentChildren;
}

/** as high before the lists are there */
export const PageHeader: FunctionComponent<PageHeaderProps> = (props) => {
  const { t, state, subtitle, children } = props;
  const { kind, key } = state.picks.value;
  const { rows, lang } = rowsOf(state);
  const listed = rows.find((row) => row.key === key);
  const own = kind === "champions" ? state.champion.value : state.thing.value;
  const name = listed?.name ?? own?.name;
  const icon = listed?.icon;

  return (
    <div class="view-header">
      <div class="view-header__portrait">
        {icon && (
          <img
            src={icon}
            alt=""
            width={60}
            height={60}
            class={kind === "augments" ? "is-sign" : ""}
          />
        )}
      </div>

      <div class="view-header__names">
        <TitleSelect
          label={t(kind)}
          title={name}
          lang={lang}
          picked={key}
          onPick={(picked) => state.pick({ kind, key: picked })}
        >
          {rows.map((row) => (
            <option key={row.key} value={row.key}>
              {row.name}
            </option>
          ))}
        </TitleSelect>
        <p>{subtitle}</p>
      </div>
      {children && <div class="view-header__tools numbers-links">{children}</div>}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}
