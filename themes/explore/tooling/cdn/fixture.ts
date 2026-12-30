// A small part of the service's /openapi.json, and lists of things as the site has them.
import type { Description } from "../../src/extensions/cdn/state/service-links.ts";
import type { Thing } from "../../src/extensions/cdn/state/things.ts";

type Parameter = NonNullable<Description["paths"][string]["get"]["parameters"]>[number];

const part = (name: string, example: string, values?: string[]): Parameter => ({
  name,
  in: "path",
  example,
  schema: { enum: values },
});

const LANGUAGE: Parameter = {
  name: "lang",
  in: "query",
  schema: { enum: ["en_us", "de_de"], default: "en_us" },
};

function operation(summary: string, media: string, parameters: Parameter[]) {
  return {
    get: {
      summary,
      tags: ["VALORANT: Agents"],
      parameters,
      responses: { 200: { content: { [media]: {} } } },
    },
  };
}

const PATCH = part("patch", "latest");
const VERSION = part("version", "latest");
const CHAMPION = part("champion", "ahri");
const SKIN = part("skinId", "7");
const AGENT = part("agent", "jett");

export const description: Description = {
  paths: {
    "/{patch}/champion/{champion}/square": operation("Square", "image/png", [PATCH, CHAMPION]),
    "/{patch}/champion/{champion}/splash-art": operation("Splash", "image/jpeg", [PATCH, CHAMPION]),
    "/{patch}/champion/{champion}/splash-art/skin/{skinId}": operation(
      "Splash of a skin",
      "image/jpeg",
      [PATCH, CHAMPION, SKIN],
    ),
    "/{patch}/champion/{champion}/model": operation("Model", "model/gltf-binary", [
      PATCH,
      CHAMPION,
    ]),
    "/{patch}/champion/{champion}/data": operation("Data", "application/json", [
      PATCH,
      CHAMPION,
      LANGUAGE,
    ]),
    "/{patch}/champion/{champion}/old-square": operation("Square (Deprecated)", "image/png", [
      PATCH,
      CHAMPION,
    ]),
    "/{patch}/champions": operation("All champions", "application/json", [PATCH]),
    "/{patch}/item/{itemId}": operation("Item", "image/png", [PATCH, part("itemId", "3089")]),
    "/{patch}/objective/{objective}": operation("Objective", "image/png", [
      PATCH,
      { ...part("objective", "baron"), schema: { examples: ["baron", "sand-worm"] } },
    ]),
    "/val/{version}/agent/{agent}/portrait": operation("Portrait", "image/png", [VERSION, AGENT]),
    "/val/{version}/agent/{agent}/role-icon": operation("Role", "image/png", [VERSION, AGENT]),
    "/val/{version}/agent/{agent}/ability-icon/{ability}": operation("Ability", "image/png", [
      VERSION,
      AGENT,
      part("ability", "q", ["c", "q"]),
    ]),
    "/val/{version}/agent/{agent}/new-thing": operation("Something new", "image/webp", [
      VERSION,
      AGENT,
    ]),
    "/val/{version}/agents": operation("All agents", "application/json", [VERSION]),
    "/endpoints": operation("The list", "application/json", []),
  },
};

/** a thing with the fields that a test is about */
export const thing = (id: string, name: string, more: Partial<Thing> = {}): Thing => ({
  id,
  name,
  english: name,
  about: "",
  icon: "",
  ...more,
});

export const AHRI = thing("Ahri", "Ahri", { otherId: "103" });
export const KAISA = thing("Kaisa", "Kai'Sa", { otherId: "145" });
