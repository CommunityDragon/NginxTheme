// What the versions of VALORANT changed of the numbers of a match (src/extensions/agents shows them): where that
// is, and which of it every page needs that leads there.

import { askService, ServiceError } from "./service.ts";
import { agentsLocale, hasAgents } from "./valorant.ts";
import { viewRoot } from "./view-root.ts";

/** the only version that knows what the others changed */
export const NEWEST = "val/latest";

const ENGLISH = "en_us";
const NOT_FOUND = 404;

/** an agent or a weapon that a version changed */
interface ChangedOne {
  name: string;
  changes: unknown[];
}

/** what a version changed; the extension knows more of it */
export interface ChangedNumbers {
  version: string;
  agents: ChangedOne[];
  weapons: ChangedOne[];
  rules: unknown[];
}

/** cdragon/history/changes/<language>.json: the versions that changed something, the newest first */
export interface AllChanged<Patch extends ChangedNumbers = ChangedNumbers> {
  /** the oldest one that has numbers */
  first: string;
  /** those that nobody could read */
  notKnown: string[];
  versions: Patch[];
}

/** a file that each language has, in English when this one has none */
export async function inTextLanguage<Content>(folder: string, name: string, ended: AbortSignal) {
  const load = (locale: string) => askService<Content>(`${folder}/${locale}${name}.json`, ended);
  const locale = agentsLocale();
  try {
    return await load(locale);
  } catch (error) {
    const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
    if (!isMissing || locale === ENGLISH) {
      throw error;
    }
    return load(ENGLISH);
  }
}

export const loadAllChanged = <Patch extends ChangedNumbers>(ended: AbortSignal) =>
  inTextLanguage<AllChanged<Patch>>(`/${NEWEST}/cdragon/history/changes`, "", ended);

/** how many numbers a version changed; something new counts as one */
export const changesIn = ({ agents, weapons, rules }: ChangedNumbers) =>
  [...agents, ...weapons].reduce(
    (sum, { changes }) => sum + Math.max(1, changes.length),
    rules.length,
  );

/** the page with all that a version changed; none when the visitor turned the extension off */
export const changedNumbersUrl = (version: string) =>
  hasAgents(NEWEST)
    ? `${viewRoot(NEWEST)}?view=agents&patch=${encodeURIComponent(version)}`
    : undefined;
