// The card's summary line: the champion's title, then its roles.
import { t } from "../../../core/i18n";

/** the text with its first letter in capitals */
export const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** the roles' names, joined as a list in the page's language. Roles are ids ("mage") in every
 *  locale: the names come from the UI strings */
export const roleNames = (roles: string[]) =>
  new Intl.ListFormat(window.CD.lang, { type: "conjunction" }).format(
    roles.map((role) => t(`champion.role.${role}`).replace(/^champion\.role\./, role)),
  );
