// Which skin line a bundle of the shop has the skins of. The files do not say it, so it is told only when it
// is certain: a bundle and its theme share the picture, the makers' name or the name that players see, and
// two of the three have to agree. Bundles that bring back skins of several lines have none.
import type { Bundle, Theme } from "./files.ts";

/** "storefrontitem_oni2themebundle" and "theme_oni2" are both "oni2". The second bundles of some teams have
 *  "visitor" in it, their themes do not */
const codeOf = (id: string) =>
  id.replace(/^(?:storefrontitem|theme)_|(?:theme)?bundle|visitor|[^a-z0-9]/g, "");

/** the themes under what they have in common with a bundle */
function themesBy(themes: Theme[], signOf: (theme: Theme) => string | null) {
  const found = new Map<string, Theme[]>();
  for (const theme of themes) {
    const sign = signOf(theme);
    if (sign) {
      found.set(sign, [...(found.get(sign) ?? []), theme]);
    }
  }
  return (sign: string | null) => found.get(sign ?? "") ?? [];
}

/** finds the theme of a bundle */
export function createThemeFinder(themes: Theme[]) {
  const withCode = themesBy(themes, ({ id }) => codeOf(id));
  const withName = themesBy(themes, ({ name }) => name);
  const withPicture = themesBy(themes, ({ picture }) => picture);

  return ({ id, name, picture, featured, banner }: Bundle): Theme | undefined => {
    const coded = withCode(codeOf(id));
    const named = withName(name);
    const pictured = [picture, featured, banner].flatMap(withPicture);
    const signs = [coded, named, pictured];

    const agreed = [...coded, ...named].find(
      (theme) => signs.filter((sign) => sign.includes(theme)).length > 1,
    );
    if (agreed) {
      return agreed;
    }
    // or nothing speaks against the name
    const isOnlyName = named.length === 1 && coded.length === 0 && pictured.length === 0;
    return isOnlyName ? named[0] : undefined;
  };
}
