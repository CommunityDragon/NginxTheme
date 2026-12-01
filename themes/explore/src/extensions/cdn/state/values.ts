// The builder's links and choices for the values picked so far.
import {
  CDN_LATEST,
  CHAMPIONS,
  DEFAULTS,
  ENDPOINTS,
  OPTIONS,
  type Param,
  SKINS,
  type Values,
} from "./endpoints";

/** a pattern with its {param}s replaced by the values */
export const fill = (pattern: string, values: Record<string, string>) =>
  pattern.replace(/\{(\w+)\}/g, (_match, name: string) => values[name]);

/** the choices for a parameter: a champion's skins depend on the champion */
export const optionsOf = (values: Values, param: Param) =>
  param === "skin" ? SKINS[values.champion].split(" ") : OPTIONS[param];

/** an endpoint's image on latest, for the values */
export const imageOf = (values: Values, endpoint: string) =>
  CDN_LATEST + fill(ENDPOINTS[endpoint][1], values);

/** the picture of one choice: a champion's square, a skin's tile, an ability or a profile icon */
export function optionImage(values: Values, param: Param, option: string) {
  if (param === "champion") {
    return `${CDN_LATEST}champion/${option}/square`;
  }
  if (param === "skin") {
    return `${CDN_LATEST}champion/${values.champion}/tile/skin/${option}`;
  }
  if (param === "ability") {
    return `${CDN_LATEST}champion/${values.champion}/ability-icon/${option}`;
  }
  return `${CDN_LATEST}profile-icon/${option}`;
}

/** an endpoint's parameters, patch first */
export const paramsOf = (endpoint: string) =>
  [
    "patch",
    ...(ENDPOINTS[endpoint][1].match(/\{\w+\}/g) || []).map((placeholder) =>
      placeholder.slice(1, -1),
    ),
  ] as Param[];

/** every value is the default one (the "same file on raw" link holds only for those) */
export const isDefault = (values: Values) =>
  (Object.keys(DEFAULTS) as Param[]).every((param) => values[param] === DEFAULTS[param]);

/** a choice as shown: champions by name, the rest in capitals */
export const optionLabel = (param: Param, option: string) =>
  param === "champion" ? option : option.toUpperCase();

/** the parameters the pick strip offers first, most specific first */
const PICK_ORDER: Param[] = ["skin", "ability", "id"];

/** the parameter the pick strip offers: the most specific one of the endpoint, else the champion */
export const pickedParam = (params: Param[]): Param =>
  PICK_ORDER.find((param) => params.includes(param)) ?? "champion";

/** the start of champions/<id>.json for a champion, as the data endpoint's preview */
export const sampleJson = (champion: string) => {
  const facts = CHAMPIONS[champion];
  return `{\n  "id": ${facts[0]},\n  "name": "${champion}",\n  "alias": "${champion}",\n  "title": "${facts[1]}",\n  "roles": [${facts[2]
    .split(",")
    .map((role) => `"${role}"`)
    .join(", ")}],\n  "spells": [ … ],\n  "skins": [ … ]\n}`;
};
