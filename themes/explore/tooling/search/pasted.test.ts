// Which file a pasted link or path means.
import assert from "node:assert/strict";
import { test } from "node:test";
import { pastedPath } from "../../src/extensions/search/state/pasted.ts";

const ICON = "game/assets/characters/aatrox/hud/icons2d/aatrox_q.png";

const FOUND: [what: string, pasted: string, path: string][] = [
  [
    "a path of the client's JSON",
    "/lol-game-data/assets/ASSETS/Characters/Aatrox/Skins/Base/AatroxLoadscreen.jpg",
    "assets/characters/aatrox/skins/base/aatroxloadscreen.jpg",
  ],
  [
    "one with its quotes and comma",
    '"/lol-game-data/assets/v1/champion-icons/1.png",',
    "v1/champion-icons/1.png",
  ],
  [
    "a texture of the game",
    "ASSETS/Characters/Aatrox/HUD/Icons2D/Aatrox_Q.dds",
    "assets/characters/aatrox/hud/icons2d/aatrox_q.png",
  ],
  ["a link to raw", `https://raw.communitydragon.org/latest/${ICON}`, ICON],
  ["one to an older patch", `https://raw.communitydragon.org/14.5/${ICON}`, ICON],
  ["one to explore", `https://explore.communitydragon.cn/lol/latest/${ICON}`, ICON],
  [
    "one to a file beside its folder",
    "https://explore.communitydragon.org/lol/pbe/game/data/spells/?view=files#f=rumble%20titan.png",
    "game/data/spells/rumble titan.png",
  ],
  ["a folder", "https://raw.communitydragon.org/json/latest/game/assets/", "game/assets/"],
  [
    "a package of the game itself",
    "/Game/Equippables/Guns/T_AK_Icon.T_AK_Icon",
    "content/equippables/guns/t_ak_icon",
  ],
  [
    "a package of a part of the game",
    "Texture2D'/Set_19/Champions/Elise/T_Elise.T_Elise'",
    "set_19/content/champions/elise/t_elise",
  ],
  [
    "one by its number",
    "/Set_19/Champions/Ahri/DA_Ahri19.21",
    "set_19/content/champions/ahri/da_ahri19",
  ],
];

for (const [what, pasted, path] of FOUND) {
  test(what, () => assert.equal(pastedPath(pasted), path));
}

test("everything else is searched as it is", () => {
  const typed = [
    "",
    "ahri",
    "champions/ahri",
    ICON,
    "game/assets/ tft",
    "*.dds",
    "Aatrox_Q.dds",
    "https://example.com/latest/ahri.png",
    "ASSETS/Characters",
  ];
  assert.deepEqual(
    typed.map(pastedPath),
    typed.map(() => ""),
  );
});
