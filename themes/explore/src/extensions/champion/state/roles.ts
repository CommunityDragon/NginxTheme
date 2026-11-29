// The card's summary line: the champion's title, then its roles.
import { t } from "../../../core/i18n";

export const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

// roles are ids ("mage") in every locale: the names come from the UI strings, joined per language
export const roleNames = (r: string[]) =>
  new Intl.ListFormat(window.CD.lang, { type: "conjunction" }).format(
    r.map((x) => t(`champion.role.${x}`).replace(/^champion\.role\./, x)),
  );
