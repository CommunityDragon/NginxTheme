// What the model viewer reads from .bin.json files and from the page's address
// (src/extensions/model/state/skin.ts, clips.ts, address.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { picksHash, readPicks, subjectOf } from "../../src/extensions/model/state/address.ts";
import { labelOf, readClips } from "../../src/lib/character/clips.ts";
import { hasMaterialsElsewhere, readSkin, withWholePaths } from "../../src/lib/character/skin.ts";
import { nameHash } from "../../src/lib/scene/name-hash.ts";

const material = (path: string, label = "Diffuse_Texture") => ({
  samplerValues: [
    { TextureName: "Mask", texturePath: "ASSETS/Characters/Lux/Mask.tex" },
    { TextureName: label, texturePath: path },
  ],
});

/** a skin with a second form, as Elementalist Lux has them */
const SKIN = {
  __linked: ["DATA/Characters/Lux/Lux.bin"],
  "Characters/Lux/Skins/Skin7": {
    skinMeshProperties: {
      skeleton: "ASSETS/Characters/Lux/Skins/Skin07/Lux_Skin07.skl",
      simpleSkin: "ASSETS/Characters/Lux/Skins/Skin07/Lux_Skin07.skn",
      texture: "ASSETS/Characters/Lux/Skins/Skin07/Lux_Skin07_TX_CM.tex",
      initialSubmeshToHide: "Wings, Recall_Orb",
      materialOverride: [
        { submesh: "Hair", texture: "ASSETS/Characters/Lux/Hair.dds" },
        { submesh: "Staff", material: "Materials/Staff" },
      ],
    },
    skinAnimationProperties: { animationGraphData: "Characters/Lux/Animations/Skin7" },
  },
  "Materials/Staff": material("ASSETS/Characters/Lux/Staff.tex"),
  Form: {
    mGearData: {
      skinMeshProperties: {
        skeleton: "ASSETS/Characters/Lux/Skins/Skin07/Lux_Skin07_Fire.skl",
        simpleSkin: "ASSETS/Characters/Lux/Skins/Skin07/Lux_Skin07_Fire.skn",
        texture: "ASSETS/Characters/Lux/Skins/Skin07/Lux_Skin07_Fire_TX_CM.tex",
      },
    },
  },
};

test("a skin's files, textures, hidden parts and forms", () => {
  const skin = readSkin(SKIN);
  assert.ok(skin);
  const [own, fire] = skin.models;
  assert.equal(skin.animations, "data/characters/lux/animations/skin7.bin.json");
  assert.equal(own.mesh, "assets/characters/lux/skins/skin07/lux_skin07.skn");
  assert.equal(own.texture, "assets/characters/lux/skins/skin07/lux_skin07_tx_cm.png");
  assert.equal(own.textures.get("hair"), "assets/characters/lux/hair.png");
  assert.equal(own.textures.get("staff"), "assets/characters/lux/staff.png");
  assert.deepEqual([...own.hidden], ["wings", "recall_orb"]);
  assert.equal(fire.name, "fire");
});

test("the fields of older patches, which start with another letter case", () => {
  const { skinMeshProperties: mesh, ...rest } = SKIN["Characters/Lux/Skins/Skin7"];
  const skin = readSkin({ Skin: { SkinMeshProperties: mesh, ...rest } });
  assert.equal(skin?.models[0].mesh, "assets/characters/lux/skins/skin07/lux_skin07.skn");
});

test("a material for the whole skin, some of it in the file its skins share", () => {
  const { skinMeshProperties: mesh, ...rest } = SKIN["Characters/Lux/Skins/Skin7"];
  const bin = { Skin: { skinMeshProperties: { ...mesh, Material: "Materials/Body" }, ...rest } };
  const shared = { "Materials/Body": material("ASSETS/Characters/Lux/Body_TX_CM.tex") };
  assert.equal(hasMaterialsElsewhere(bin), true);
  assert.equal(hasMaterialsElsewhere({ ...bin, ...shared, ...SKIN }), false);
  const skin = readSkin(bin, (link) => shared[link as keyof typeof shared]);
  // the texture beside it is that of the skin it was made from
  assert.equal(skin?.models[0].texture, "assets/characters/lux/body_tx_cm.png");
  assert.ok(skin?.models[0].material);
});

test("a list of animations that is named by a number is found by its skin", () => {
  const { skinMeshProperties: mesh } = SKIN["Characters/Lux/Skins/Skin7"];
  const withList = (name: string) =>
    readSkin({
      Skin: {
        skinMeshProperties: { ...mesh, skinScale: 1.5 },
        skinAnimationProperties: { animationGraphData: `{${numberOf(name)}}` },
      },
    });
  const numberOf = (name: string) => nameHash(name).toString(16).padStart(8, "0");
  const skin = withList("Characters/Lux/Animations/Skin7");
  assert.equal(skin?.animations, "data/characters/lux/animations/skin7.bin.json");
  assert.equal(skin?.models[0].scale, 1.5);
  assert.equal(withList("Somewhere/Else")?.animations ?? "", "");
});

test("a list with a name of its own is among the files the skin needs", () => {
  const list = "characters/petduckbill/animations/battleacademia";
  const skin = readSkin({
    __linked: [
      "Characters/PetDuckbill",
      "DATA/Characters/PetDuckbill/Animations/BattleAcademia.bin",
    ],
    Skin: {
      skinMeshProperties: { simpleSkin: "ASSETS/Characters/PetDuckbill/Duckbill.skn" },
      skinAnimationProperties: { animationGraphData: `{${nameHash(list).toString(16)}}` },
    },
  });
  assert.equal(skin?.animations, `data/${list}.bin.json`);
});

test("a file without a folder is in the folder of the skin", () => {
  const skin = readSkin({
    Skin: { skinMeshProperties: { simpleSkin: "SRU_Baron.skn", texture: "SRU_Baron_TX_CM.dds" } },
  });
  assert.ok(skin);
  const folder = "data/characters/sru_baron/skins";
  const { mesh, texture, skeleton } = withWholePaths(skin.models[0], "sru_baron", 0);
  assert.deepEqual(
    [mesh, texture, skeleton],
    [`${folder}/base/sru_baron.skn`, `${folder}/base/sru_baron_tx_cm.png`, ""],
  );
  assert.equal(
    withWholePaths(skin.models[0], "sru_baron", 2).mesh,
    `${folder}/skin02/sru_baron.skn`,
  );
  const lux = readSkin(SKIN);
  assert.deepEqual(lux && withWholePaths(lux.models[0], "lux", 7), lux?.models[0]);
});

test("a .bin.json without a mesh is no skin", () => {
  assert.equal(readSkin({ __linked: [], Other: { name: "x" } }), undefined);
});

const atomic = (file: string, more = {}) => ({
  mAnimationResourceData: { mAnimationFilePath: `ASSETS/Characters/Ahri/${file}.anm` },
  ...more,
});

const GRAPH = {
  Graph: {
    mClipDataMap: {
      Spell1: atomic("Spell1", {
        startFrame: 3,
        mEventDataMap: {
          Orb: {
            __type: "SubmeshVisibilityEventData",
            mStartFrame: 4,
            mEndFrame: 9,
            mShowSubmeshList: ["Orb"],
          },
          Portrait: {
            __type: "SubmeshVisibilityEventData",
            mHideSubmeshList: ["Body"],
            ApplyOnlyToAvatarMeshes: true,
          },
          Hand: {
            __type: "JointSnapEventData",
            mJointNameToOverride: "Weapon",
            mJointNameToSnapTo: "L_Hand",
          },
        },
      }),
      Idle1: { mClipNameList: ["Idle_In", "Idle_Draw"] },
      Idle_In: atomic("Idle_In"),
      Idle_Draw: {
        mSelectorPairDataList: [
          { mClipName: "Idle_Rare", mProbability: 0.1 },
          { mClipName: "Idle_Often", mProbability: 0.9 },
        ],
      },
      Idle_Rare: atomic("Idle_Rare"),
      Idle_Often: atomic("Idle_Often"),
      Run: atomic("Run"),
      "{1efabc75}": atomic("Ahri_Base_Backflip"),
      "{0dfabc75}": atomic("Run"),
    },
  },
};

test("a graph's clips, idle and run first, each file once", () => {
  const { clips, idle } = readClips(GRAPH, "ahri");
  assert.deepEqual(
    clips.map(({ name }) => name),
    ["Idle_In", "Idle_Often", "Idle_Rare", "Run", "Spell1", "backflip"],
  );
  // a sequence ends in its last clip, a draw in the likeliest one
  assert.equal(idle?.name, "Idle_Often");
  const { named } = readClips(GRAPH, "ahri");
  assert.equal(named("idle1")?.name, "Idle_Often");
  assert.equal(named("Dance"), undefined);

  const spell = clips[4];
  assert.deepEqual([spell.from, spell.label], [3, "Spell 1 (Q)"]);
  assert.deepEqual(spell.partChanges, [{ from: 4, to: 9, shown: ["orb"], hidden: [] }]);
  assert.equal(spell.snaps[0].target, "L_Hand");
});

test("clips that move some joints only play along with the body's", () => {
  const graph = {
    mMaskDataMap: { Cape: { mWeightList: [0, 0, 1] }, Nothing: { mWeightList: [0, 0, 0] } },
    mClipDataMap: {
      "{0dfabc75}": atomic("Skins/Skin02/Ahri_Skin02_Idle1", { mMaskDataName: "Cape" }),
      "{0dfabc76}": atomic("Nothing", { mMaskDataName: "Nothing" }),
      Idle1_Base: atomic("Idle1"),
      Idle1: {
        __type: "ParallelClipData",
        mClipNameList: ["Idle1_Base", "{0dfabc75}", "{0dfabc76}"],
      },
    },
  };
  const { clips, idle } = readClips({ graph }, "ahri");
  assert.deepEqual(clips, [idle]);
  assert.equal(idle?.name, "Idle1_Base");
  assert.deepEqual(idle?.along, [
    { file: "assets/characters/ahri/skins/skin02/ahri_skin02_idle1.anm", weights: [0, 0, 1] },
  ]);
});

test("a graph whose clips point at each other ends", () => {
  const circle = { mClipDataMap: { Idle1: { mClipNameList: ["Idle1"] } } };
  assert.equal(readClips({ circle }, "ahri").idle, undefined);
});

test("clip names as words", () => {
  assert.equal(labelOf("Attack1_ToIdle"), "Attack 1 to idle");
  assert.equal(labelOf("Spell4_Wndup"), "Spell 4 (R) windup");
  assert.equal(labelOf("RunFast"), "Run fast");
});

test("the character, skin and mesh of an address", () => {
  const folder = "game/assets/characters/ahri/skins/skin07/";
  assert.deepEqual(subjectOf(folder, "?view=model&file=Ahri_Skin07.skn"), {
    character: "ahri",
    skin: 7,
    file: "assets/characters/ahri/skins/skin07/ahri_skin07.skn",
    animation: "",
  });
  assert.deepEqual(subjectOf(`${folder}animations/`, "?view=model&file=Ahri_Run.anm"), {
    character: "ahri",
    skin: 7,
    file: "",
    animation: "assets/characters/ahri/skins/skin07/animations/ahri_run.anm",
  });
  assert.deepEqual(subjectOf("game/data/characters/ahri/", "?view=model&file=../x.skn"), {
    character: "ahri",
    skin: 0,
    file: "",
    animation: "",
  });
});

test("what the visitor picked survives the address", () => {
  const picks = { skin: 7, form: "fire", clip: "Spell1 & more" };
  assert.deepEqual(readPicks(picksHash(picks)), picks);
  assert.deepEqual(readPicks("#skin=abc"), { skin: undefined, form: undefined, clip: undefined });
});
