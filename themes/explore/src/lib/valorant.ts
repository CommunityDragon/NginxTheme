// Where VALORANT's agents, skins and collectibles are (src/extensions/agents), for the pages that link to
// them, what each version has, and the language of their texts.
import { riotLocale } from "./localized.ts";

const VERSIONS = /^val\/(?:latest|\d+\.\d+\.\d+\.\d+)$/;

/** came without texts, so that nothing in it has a name; the extension's manifest leaves it out too */
const WITHOUT_TEXTS = "val/11.00.00.3635925";

/** whether the version ("val/latest") has them and the visitor did not turn the page off */
export const hasAgents = (version: string) =>
  VERSIONS.test(version) && version !== WITHOUT_TEXTS && !window.CD.disabledExtensions.agents;

/** a version as a number: 1102 for "val/11.02.00.3711445" */
export function numberOf(version: string) {
  const [, act, patch] = /^val\/(\d+)\.(\d+)/.exec(version) ?? [];
  return act ? Number(act) * 100 + Number(patch) : Number.POSITIVE_INFINITY;
}

/** older versions have only names and texts */
export const hasPictures = (version: string) => numberOf(version) >= 1102;

/** the kinds of files, and what one of each is called in addresses and in cdragon/names */
export const KIND_WORDS = {
  agents: "agent",
  skins: "skin",
  weapons: "weapon",
  themes: "theme",
  cards: "card",
  sprays: "spray",
  buddies: "buddy",
  titles: "title",
  borders: "border",
  flex: "flex",
  maps: "map",
  modes: "mode",
  ranks: "rank",
  shields: "shield",
  currencies: "currency",
  passes: "pass",
  bundles: "bundle",
  seasons: "season",
  events: "event",
} as const;

/** the page of one of them: ("val/latest", "skin", "ak_oni2"). An ability is on the page of its agent and a
 *  colour on that of its skin, whose id stands in front: "wushu/Q", "ak_oni2/ak_oni2_v1" */
export function agentsPageUrl(version: string, kind: string, key: string) {
  const [first, second] = key.split("/").map(encodeURIComponent);
  const owner = OWNERS[kind];
  const thing = owner ? `${owner}=${first}&${kind}=${second}` : `${kind}=${first}`;
  return `/${version}/?view=agents&${thing}`;
}

/** what has no page of its own, and whose page it is on */
const OWNERS: Partial<Record<string, string>> = { ability: "agent", colour: "skin" };

/** the languages of the site that VALORANT has texts in, besides English */
const WITH_TEXTS =
  /^(?:ar_ae|de_de|es_es|es_mx|fr_fr|id_id|it_it|ja_jp|ko_kr|pl_pl|pt_br|ru_ru|th_th|tr_tr|vi_vn|zh_cn|zh_tw)$/;

/** Riot's name of the language the texts are in */
export const agentsLocale = () => (WITH_TEXTS.test(riotLocale()) ? riotLocale() : "en_us");
