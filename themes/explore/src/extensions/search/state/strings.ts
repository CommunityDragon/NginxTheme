// The palette's text: its English strings, and the helpers that translate and format numbers.
//
// English, inline: the build keeps palette.* out of the shared English dictionary (other languages
// get them from the lazy dictionary, through opts.t). Same text as the "palette" block of en.json
// (search.in and tools.inside, which the scope row borrows, normally come from the shared one, like
// list.nearest over a mistyped name,
// tools.numbers, tools.skins, tools.collection, tools.cards, tools.fighters and tools.agents over what is found
// by name, and tools.sounds under an agent's or a champion's name; the lines to pages borrow four more).
import { useMemo } from "preact/hooks";
import type { SearchOpts } from "./types";

/** the palette's English text: used for a key the page's dictionary does not have */
export const ENGLISH: Record<string, string> = {
  "palette.label": "Search files",
  "palette.placeholder": "Search files and folders",
  "palette.placeholderNames": "Search files, champions, items",
  "palette.placeholderCards": "Search files, cards, relics",
  "palette.placeholderFighters": "Search files, fighters, moves",
  "palette.placeholderAgents": "Search files, agents, skins",
  "palette.placeholderSkins": "Search files, skins, icons",
  "palette.folder": "This folder",
  "palette.patch": "Whole patch",
  "palette.noFolder": "This folder isn't in the file list, so the whole patch is searched instead.",
  "palette.prep": "Preparing search…",
  "palette.dl": "Downloading the file list…",
  "palette.dlPct": "Downloading the file list… {pct}",
  "palette.dlHint": "Only needed once per patch. The list is then kept on this device.",
  "palette.dlFolder": "Results from this folder show up as soon as its part of the list arrives.",
  "palette.near": "No exact match, showing results for “{q}”",
  "palette.nearAlso": "Also showing results for “{q}”",
  "palette.folderHint": "Only this folder was searched. The file may be elsewhere in the patch.",
  "search.in": "Search in {scope}",
  "tools.inside": "Search inside files",
  "list.nearest": "Did you mean {name}?",
  "tools.extensions": "Extensions",
  "settings.moreExtensionsDesc": "Small additions to this site",
  "tools.interface": "Game interface",
  "tools.interfaceDesc": "Every icon and button of the HUD, and its screens drawn live.",
  "palette.interfaceWords": "interface, hud, ui, icons, buttons, screens",
  "tools.numbers": "Champions and items",
  "tools.cards": "Runeterra cards",
  "tools.fighters": "2XKO fighters",
  "tools.agents": "VALORANT agents and skins",
  "tools.skins": "League skins",
  "tools.collection": "TFT collection",
  "tools.sounds": "Voice lines",
  "palette.files": "Files",
  "palette.item": "Item",
  "palette.rune": "Rune",
  "palette.unit": "Unit",
  "palette.augment": "Augment",
  "palette.passive": "Passive",
  "palette.ability": "Ability",
  "palette.trait": "Trait",
  "palette.card": "Card",
  "palette.relic": "Relic",
  "palette.power": "Power",
  "palette.adventure": "Adventure",
  "palette.guardian": "Guardian",
  "palette.board": "Board",
  "palette.cardback": "Card back",
  "palette.playerIcon": "Icon",
  "palette.move": "Move",
  "palette.skin": "Skin",
  "palette.taunt": "Taunt",
  "palette.sticker": "Sticker",
  "palette.title": "Title",
  "palette.clothes": "Avatar",
  "palette.emote": "Emote",
  "palette.finisher": "Finisher",
  "palette.stage": "Stage",
  "palette.fuse": "Fuse",
  "palette.weapon": "Weapon",
  "palette.theme": "Skin line",
  "palette.spray": "Spray",
  "palette.buddy": "Gun buddy",
  "palette.border": "Level border",
  "palette.flex": "Flex",
  "palette.map": "Map",
  "palette.mode": "Mode",
  "palette.rank": "Rank",
  "palette.shield": "Shield",
  "palette.currency": "Currency",
  "palette.pass": "Pass",
  "palette.bundle": "Bundle",
  "palette.season": "Season",
  "palette.event": "Event",
  "palette.line": "Skin line",
  "palette.icon": "Summoner icon",
  "palette.ward": "Ward skin",
  "palette.banner": "Banner",
  "palette.trophy": "Trophy",
  "palette.legend": "Little Legend",
  "palette.arena": "Arena",
  "palette.boom": "Boom",
  "palette.portal": "Portal",
  "palette.partial": "Showing files indexed so far",
  "palette.nResults.one": "{n} result",
  "palette.nResults.other": "{n} results",
  "palette.nMore.one": "{n}+ results",
  "palette.nMore.other": "{n}+ results",
  "palette.empty": "No files match “{q}”.",
  "palette.emptyHint": "Try part of a name, a path like champions/ahri, or a glob like *.ogg",
  "palette.recent": "Recent searches",
  "palette.opened": "Recently opened",
  "palette.clear": "Clear",
  "palette.more": "Show more",
  "palette.copy": "Copy link",
  "palette.copied": "Link copied",
  "palette.cancel": "Cancel",
  "palette.retry": "Retry",
  "palette.errOffline": "You are offline. Search needs to download the file list once.",
  "palette.errMissing": "This patch has no file list to search.",
  "palette.errFailed": "Could not load the file list.",
  "palette.find": "Search with a picture",
  "palette.findWords": "Pictures that look like “{q}”",
  "palette.kMove": "move",
  "palette.kOpen": "open",
  "palette.kCopy": "copy link",
  "palette.kScope": "folder or patch",
  "palette.kClose": "close",
  "palette.kTab": "Tab",
  "palette.kEsc": "Esc",
};

/** a key's text, its {name} placeholders filled in from values */
export type Translate = (key: string, values?: Record<string, string | number>) => string;
/** a plural key's text for count, {n} formatted */
export type TranslatePlural = (key: string, count: number) => string;

/** the palette's text helpers for the opts' language: tr (a key, {x} filled in), tn (a plural key,
 *  {n} formatted) and percentFormat */
export function useText(opts: SearchOpts) {
  const lang = opts.lang || window.CD?.lang || document.documentElement.lang || "en";
  const [numberFormat, percentFormat, pluralRules] = useMemo(() => {
    try {
      return [
        new Intl.NumberFormat(lang),
        new Intl.NumberFormat(lang, { style: "percent" }),
        new Intl.PluralRules(lang),
      ];
    } catch {
      return [
        new Intl.NumberFormat(),
        new Intl.NumberFormat(undefined, { style: "percent" }),
        new Intl.PluralRules(),
      ];
    }
  }, [lang]);

  const translate: Translate = (key, values) => {
    let text = opts.t(key);
    if (!text || text === key) {
      text = ENGLISH[key] ?? key;
    }
    return values ? text.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? "")) : text;
  };

  /** plural: key.one / key.few / … / key.other by the UI language's rules, {n} formatted in it */
  const tn: TranslatePlural = (key, count) => {
    const text =
      opts.t(`${key}.${pluralRules.select(count)}`) ||
      opts.t(`${key}.other`) ||
      ENGLISH[`${key}.${count === 1 ? "one" : "other"}`];
    return text.replace("{n}", numberFormat.format(count));
  };

  return { tr: translate, tn, percentFormat };
}
