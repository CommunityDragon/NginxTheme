// Whose a card, a spray, a buddy or a title is. The files do not say it, but the makers keep what belongs
// together in folders with the same name: "wushu" for what is Jett's, "oni2" for the second Oni bundle. Only
// what such a folder says is told here; many more things have an agent on them. The gear of an agent is the only
// thing whose file names its owner.
import type { ThingKind } from "./address.ts";
import { createThemeFinder } from "./bundle-themes.ts";
import type { Agent, Listed, Theme } from "./files.ts";

/** the folders of the first agents' cards have their names in English, and an early one of Omen */
const CARD_FOLDERS: Record<string, string> = {
  brimstone: "sarge",
  cypher: "gumshoe",
  jett: "wushu",
  omen: "wraith",
  raze: "clay",
  reyna: "vampire",
  sage: "thorne",
  sova: "hunter",
  stealthboi: "stealth",
  viper: "pandemic",
};

/** the cards for a player who has mastered an agent */
const MASTERY = /^playercard_bloomline_([a-z0-9]+)_/;

/** their folders say nothing about an agent */
const WITHOUT_AGENT: ThingKind[] = ["agents", "themes", "bundles", "seasons", "events"];

const foldersOf = (asset: string) => asset.toLowerCase().split("/").slice(0, -1);

/** "theme_oni2" keeps its things in folders with the name "oni2" */
const codeOf = ({ id }: Theme) => id.replace(/^theme_/, "");

export interface Owners {
  agentOf: (listed: Listed) => Agent | undefined;
  /** the theme of a skin or a bundle, or that of what is in its folder; an agent's own is not a skin line */
  themeOf: (listed: Listed) => Theme | undefined;
}

/** each agent has a theme with the same name for the weapon that comes with them */
export function createOwners(agents: Agent[], themes: Theme[]): Owners {
  const agentIds = new Map(agents.map((agent) => [agent.id, agent]));
  const agentNames = new Map(agents.map((agent) => [agent.name, agent]));
  const themeCodes = new Map(themes.map((theme) => [codeOf(theme), theme]));

  const themeOfBundle = createThemeFinder(themes);

  const agentOfTheme = (theme: Theme | undefined) => theme && agentNames.get(theme.name);

  function themeIn({ kind, thing }: Listed) {
    switch (kind) {
      case "skins":
        return themeCodes.get((thing.theme ?? "").replace(/^theme_/, ""));
      case "bundles":
        return themeOfBundle(thing);
      case "passes":
      case "seasons":
      case "events":
        return undefined;
      default: {
        const folders = "asset" in thing ? foldersOf(thing.asset).reverse() : [];
        return themeCodes.get(folders.find((folder) => themeCodes.has(folder)) ?? "");
      }
    }
  }

  function agentOf(listed: Listed) {
    const { kind, thing } = listed;
    if (kind === "passes") {
      return thing.of?.kind === "agents" ? agentIds.get(thing.of.id) : undefined;
    }
    if (WITHOUT_AGENT.includes(kind) || !("asset" in thing)) {
      return undefined;
    }
    const folders = foldersOf(thing.asset);
    const names =
      kind === "cards" ? folders.map((folder) => CARD_FOLDERS[folder] ?? folder) : folders;
    const id = MASTERY.exec(thing.id)?.[1] ?? names.find((name) => agentIds.has(name));
    return agentIds.get(id ?? "") ?? agentOfTheme(themeIn(listed));
  }

  return {
    agentOf,
    themeOf(listed) {
      const theme = themeIn(listed);
      return agentOfTheme(theme) ? undefined : theme;
    },
  };
}
