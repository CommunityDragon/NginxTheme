// A small version of VALORANT for the tests of the agents page (src/extensions/agents/state): the library as
// it is once every file is there.
import { signal } from "@preact/signals";
import type { Lists } from "../../src/extensions/agents/state/files.ts";
import type { Library } from "../../src/extensions/agents/state/library.ts";
import { libraryOf } from "../list-library.ts";

type Some<K extends keyof Lists> = Partial<Lists[K][number]>[];

const role = (id: string) => ({ id, name: id, description: "" }) as Lists["agents"][number]["role"];

export const agents = [
  {
    id: "thorne",
    name: "Sage",
    role: role("sentinel"),
    abilities: [{ slot: "Q", name: "Slow Orb", description: "", picture: null }],
  },
  {
    id: "wushu",
    name: "Jett",
    role: role("duelist"),
    abilities: [
      { slot: "C", name: "Cloudburst", description: "", picture: null },
      { slot: "Q", name: "Updraft", description: "", picture: null },
    ],
  },
] as Some<"agents"> as Lists["agents"];

export const themes = [
  { id: "theme_oni", name: "Oni", skins: ["pistol_oni"] },
  { id: "theme_oni2", name: "Oni", skins: ["ak_oni2"] },
  { id: "theme_prism", name: "Prism", skins: ["ak_prism"] },
  // for the weapon that comes with her
  { id: "theme_jettagent", name: "Jett", skins: ["pistol_gameover"] },
] as Some<"themes"> as Lists["themes"];

const PERSONAL = "ShooterGame/Content/Personalization";

/** two agents, two weapons, and a few things to collect */
export function smallVersion() {
  const library = libraryOf<Library>("val/latest", {
    agents,
    themes,
    weapons: [
      { id: "basepistol", name: "Classic", class: { id: "sidearm", name: "" } },
      { id: "ak", name: "Vandal", class: { id: "rifle", name: "" } },
    ],
    skins: [
      { id: "ak_prism", name: "Prism Vandal", weapon: "ak", theme: "theme_prism" },
      { id: "ak_oni2", name: "Oni Vandal", weapon: "ak", theme: "theme_oni2" },
      { id: "ak_standard", name: "Standard Vandal", weapon: "ak", theme: null, isStandard: true },
      { id: "pistol_oni", name: "Oni Classic", weapon: "basepistol", theme: "theme_oni" },
      {
        id: "pistol_gameover",
        name: "Game Over Classic",
        weapon: "basepistol",
        theme: "theme_jettagent",
        asset: "ShooterGame/Content/Equippables/Guns/Gameover/Pistol",
      },
    ] as Some<"skins"> as Lists["skins"],
    cards: [
      { id: "card_oni2", name: "Oni Card", asset: `${PERSONAL}/PlayerCards/Oni2/Card_Oni2` },
      { id: "card_jett", name: "Breeze Card", asset: `${PERSONAL}/PlayerCards/Jett/Card_Jett` },
      { id: "card_jettish", name: "Jett Fan Card", asset: `${PERSONAL}/PlayerCards/Fans/Card_Fan` },
      {
        id: "playercard_bloomline_thorne_1",
        name: "Sage Mastery Card",
        asset: `${PERSONAL}/PlayerCards/Mastery/Card_1`,
      },
    ] as Some<"cards"> as Lists["cards"],
    titles: [
      {
        id: "title_boss",
        name: "Boss Title",
        text: "Boss",
        asset: `${PERSONAL}/Titles/Title_Boss`,
      },
    ] as Some<"titles"> as Lists["titles"],
    maps: [
      { id: "hurm_alley", name: "District", coordinates: "" },
      { id: "ascent", name: "Ascent", coordinates: "45°26'BF'N,12°20'Q'E" },
    ] as Some<"maps"> as Lists["maps"],
    ranks: [
      { id: "iron_1", name: "IRON 1", number: 3 },
      { id: "unranked", name: "UNRANKED", number: 0 },
    ] as Some<"ranks"> as Lists["ranks"],
  });
  return { ...library, owners: signal(createOwners(agents, themes)) };
}

const { createOwners } = await import("../../src/extensions/agents/state/owners.ts");
