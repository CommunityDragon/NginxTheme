// What the styles do with something under the mouse (:hover) would stay on a touch screen after the finger has left,
// until the next tap somewhere else. There they last for as long as the finger is down (:active) instead. Styles that
// ask for (hover: hover) themselves are left as they are.
import postcss, { type AtRule, type Root, type Rule } from "postcss";

const HOVER = /:hover\b/g;

const isHover = (selector: string) => selector.search(HOVER) >= 0;

/** whether the rule is in a query for a mouse, or for none, already */
function asksForMouse(rule: Rule): boolean {
  let parent = rule.parent as AtRule | undefined;
  while (parent?.type === "atrule") {
    if (/\(hover:/.test(parent.params)) {
      return true;
    }
    parent = parent.parent as AtRule | undefined;
  }
  return false;
}

/** writes each :hover of the stylesheet for a mouse, and as :active for a finger */
export function touchRules(sheet: Root): void {
  const rules: Rule[] = [];
  sheet.walkRules((rule) => {
    if (isHover(rule.selector) && !asksForMouse(rule)) {
      rules.push(rule);
    }
  });

  for (const rule of rules) {
    const selectors = rule.selectors.filter(isHover);
    const others = rule.selectors.filter((selector) => !isHover(selector));
    const pressed = selectors.map((selector) => selector.replace(HOVER, ":active"));
    const media = (params: string, own: string[]) =>
      postcss.atRule({ name: "media", params, nodes: [rule.clone({ selectors: own })] });

    rule.after([media("(hover:hover)", selectors), media("(hover:none)", pressed)]);
    if (others.length > 0) {
      rule.selectors = others;
    } else {
      rule.remove();
    }
  }
}

/** the same for a stylesheet that is still text */
export function forTouch(css: string): string {
  if (!isHover(css)) {
    return css;
  }
  const sheet = postcss.parse(css);
  touchRules(sheet);
  return sheet.toString();
}
