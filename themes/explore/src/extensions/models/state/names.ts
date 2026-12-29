// What the game calls its little legends and arenas. Their names are in the files of League's client, whose
// pictures are named like the models: Tooltip_AkaliDragon_Beatmaker_Tier1.png is of
// akalidragon_beatmaker_beatmaker_tier1. Where the makers changed their minds between the two, the lists
// below say which picture it is. A model without a picture gets its own name as words.

/** the start of a legend's key, and what its picture has in place of it */
const LEGENDS: [start: RegExp, name: string][] = [
  [/^aoshin_base_spiritfairy/, "aoshin_spiritfairy_spiritfairy"],
  [/^(turtle|penguknight)_spiritfairy(?=\d)/, "$1_spiritfairy_spiritfairy"],
  [/^bunny_witchbunbun_classic/, "bunny_witchbunbun_witch1"],
  [/^bunny_witchbunbun_variant1/, "bunny_witchbunbun_witch2"],
  [/^bunny_witchbunbun_variant2/, "bunny_witchbunbun_witch3"],
  [/^bunny_witchbunbun_variant3/, "bunny_witchbunbun_witch4"],
  [/^bunny_witchbunbun_variant4/, "bunny_witchbunbun_witch5"],
  [/^chibigwen_ionicspark_.*/, "chibigwen_ionicspark_ionicspark_tier1"],
  [/^chibigwen_soulflghter_soulflghter/, "chibigwen_soulfighter_soulfighter"],
  [/^chibishyvana(base|dragon)_prestigeimmortaljourney/, "chibishyvana_base_classic"],
  [/^dswhale_koi_koi1/, "dswhale_koi_koi"],
  [/^ghosty_base_(galaxiesvictorious|victorious)/, "ghosty_$1"],
  [/^hextechbirb_starguardiantocker/, "hextechbirb_starguardian_starguardiantocker"],
  [/^owl_base_/, "heroicowl_base_"],
  [/^sgpig_journey_lucky/, "sgpig_journey_fuwa"],
  [/^tftavatar_astronaut(?=_tier)/, "tftavatar_astronaut_astronaut"],
  [/^tftavatar_(blue|starguardian|ufo)_\1_tier1/, "tft_avatar_$1"],
  [/^tftavatar_daft_daft/, "tftavatar_edm_edm"],
  [/^tftavatar_journey_sprite/, "tftavatar_sprite"],
];

/** the same for the arenas */
const ARENAS: [start: RegExp, name: string][] = [
  [/^base_([a-f])$/, "base$1"],
  [/^base_baselinetest$/, "base"],
  [/^base_dragon_cloud$/, "draconic_cloud"],
  [/^base_dragon_earth$/, "draconic_mountain"],
  [/^base_dragon_fire$/, "draconic_infernal"],
  [/^base_dragon_ocean$/, "draconic_ocean"],
  [/^freljord_avarosan$/, "avarosa"],
  [/^freljord_(frostguard|wintersclaw)$/, "$1"],
  [/^galaxies_/, "galaxy_"],
  [/^ionicspark$/, "ionicsparkarena"],
  [/^lunarrevelmodern$/, "lunarrevel_modern"],
  [/^overgrowngrove$/, "overgrown_grove"],
  [/^set5_5_kitchen$/, "dawnofheroes_goldenbakery"],
  [/^set5_5_saloon$/, "dawnofheroes_highnoonsaloon"],
  [/^set5_5_/, "dawnofheroes_"],
  [/^set5_chaos$/, "reckoning_courtofchaos"],
  [/^set5_harmony$/, "reckoning_realmofharmony"],
  [/^set5_lair$/, "reckoning_countspatula"],
  [/^set5_order$/, "reckoning_orderofsanctum"],
  [/^set5_poolparty$/, "reckoning_splashparty"],
  [/^set6_jinx$/, "gizmosandgadgets_jinxexplodyfunland"],
  [/^set6_vi$/, "gizmosandgadgets_vipummelpit"],
  [/^set6_zauncity$/, "zauncity"],
  [/^set6_(?!5_)/, "gizmosandgadgets_"],
  [/^t1esports$/, "t1_e_sports"],
  [/^worlds$/, "pandateahouse"],
];

const otherwise = (key: string, names: [RegExp, string][]) => {
  const [start, name] = names.find(([pattern]) => pattern.test(key)) ?? [];
  return start && name !== undefined ? key.replace(start, name) : key;
};

/** something of League's client that has a picture and a name */
export interface Pictured {
  name: string;
  loadoutsIcon: string;
}

/** by the name of their pictures, without what all of them have */
export function byPicture<T extends Pictured>(things: T[]): Map<string, T> {
  const nameOf = ({ loadoutsIcon }: T) => {
    const [file] = (loadoutsIcon.split("/").at(-1) ?? "").toLowerCase().split(".");
    return file.replace(/^tooltip_|^square_(?:battlefield|exporter)_lg_/, "");
  };
  return new Map(things.map((thing) => [nameOf(thing), thing]));
}

/** the legend or the arena that a model is of */
export function pictured<T>(things: Map<string, T>, key: string, kind: "legends" | "arenas") {
  const name = otherwise(key, kind === "legends" ? LEGENDS : ARENAS);
  return things.get(name) ?? things.get(`${name}_tier1`);
}

/** the parts of a name of the makers: "ElderDragon19" is "Elder", "Dragon" and "19" */
export const partsOf = (name: string) =>
  name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)/g, "$1 $2")
    .replace(/(\d)([a-zA-Z])/g, "$1 $2")
    .split(/[\s_/]+/)
    .filter(Boolean);

/** what says nothing about a unit: whose data it is, and its set */
const EMPTY_PARTS = /^(?:da|s|minion|tactician|\d+)$/i;

/** a name of the makers as words, without what says nothing or was said: "River Sprite Bee" */
export function wordsIn(name: string) {
  const words: string[] = [];
  for (const part of partsOf(name)) {
    const isSaid = words.join("").toLowerCase().includes(part.toLowerCase());
    if (!EMPTY_PARTS.test(part) && !isSaid) {
      words.push(part);
    }
  }
  return words.join(" ");
}
