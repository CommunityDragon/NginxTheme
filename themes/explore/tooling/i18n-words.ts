// node tooling/i18n-words.ts de
// Check matches in context. The same English label, like “Play”, can have different meanings.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { flatten, readJson } from "./i18n/compare-locales.ts";

const src = fileURLToPath(new URL("../src", import.meta.url));
const tag = process.argv[2];
if (!tag || !readdirSync(join(src, "i18n/locales")).includes(`${tag}.json`) || tag === "en") {
  console.error("Usage: node tooling/i18n-words.ts <locale>, e.g. de");
  process.exit(1);
}
const { language, region } = new Intl.Locale(tag).maximize();
const locale = `${language}_${region?.toLowerCase()}`;
const plain = (text: string) =>
  text
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
const normalized = (text: string) =>
  plain(text)
    .replace(/\u00ad/g, "")
    .replace(/[.:]+$/, "")
    .toLowerCase();
const labels = new Map<string, { file: string; key: string; text: string; ours: string }[]>();
const extensions = readdirSync(join(src, "extensions")).map((id) => `extensions/${id}/i18n`);
for (const file of [
  "i18n/locales",
  "embed/i18n",
  "lib/changes/i18n",
  "lib/character/words",
  ...extensions,
]) {
  const path = (lang: string) => join(src, file, `${lang}.json`);
  if (!existsSync(path("en")) || !existsSync(path(tag))) {
    continue;
  }
  const translations = flatten(readJson(path(tag))).strings;
  for (const [key, text] of Object.entries(flatten(readJson(path("en"))).strings)) {
    if (!text || text.includes("{") || text.split(/\s+/).length > 5 || !translations[key]) {
      continue;
    }
    const word = normalized(text);
    const group = labels.get(word) ?? [];
    group.push({ file, key, text, ours: translations[key] });
    labels.set(word, group);
  }
}

function address(game: string, lang: string) {
  const base = `https://static.communitydragon.org/${game}/latest`;
  if (game === "lor") {
    return `${base}/gameplaydata/localizedtext_${lang}.json`;
  }
  if (game === "val" || game === "2xko") {
    const dir = game === "val" ? "shootergame" : "lion";
    return `${base}/${dir}/content/localization/game/${lang.replace("_", "-")}/game.json`;
  }
  return `https://raw.communitydragon.org/latest/cdragon/texts/${game}/${lang}.json`;
}

async function client(game: string, lang: string) {
  const url = address(game, lang);
  const response = await fetch(url);
  if (response.status === 404 && lang !== "en_us") {
    console.error(`${game}: no ${lang} dictionary`);
    return;
  }
  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }
  const data = await response.json();
  if (game === "val" || game === "2xko") {
    return flatten(data).strings;
  }
  return (data.entries ?? data) as Record<string, string>;
}

const games: Record<string, string> = {
  agents: "val",
  cards: "lor",
  fighters: "2xko",
  tftset: "tft",
  collection: "tft",
  tftplan: "tft",
  champion: "lol",
  runes: "lol",
  numbers: "lol",
  skins: "lol",
};
for (const game of ["lol", "tft", "val", "lor", "2xko"]) {
  const translated = await client(game, locale);
  if (!translated) {
    continue;
  }
  const english = await client(game, "en_us");
  const matches = new Map<string, Map<string, string[]>>();
  for (const [key, value] of Object.entries(english ?? {})) {
    const word = typeof value === "string" && normalized(value);
    const local = translated[key];
    if (!word || !labels.has(word) || typeof local !== "string" || !plain(local)) {
      continue;
    }
    const variants = matches.get(word) ?? new Map<string, string[]>();
    const text = plain(local);
    const keys = variants.get(text) ?? [];
    keys.push(key);
    variants.set(text, keys);
    matches.set(word, variants);
  }
  for (const [word, variants] of matches) {
    const ranked = [...variants].sort((a, b) => b[1].length - a[1].length);
    const examples = ranked.map(([text, keys]) => `${text} (${keys.length}, ${keys[0]})`);
    for (const { file, key, text, ours } of labels.get(word) ?? []) {
      const section = file.startsWith("extensions/") ? file.split("/")[1] : key.split(".")[0];
      const owner = games[section];
      const same = ranked.some(([value]) => normalized(value) === normalized(ours));
      if ((owner && owner !== game) || same) {
        continue;
      }
      console.log(`${file}:${key} | ${text} | ${ours} | ${game}: ${examples.join(", ")}`);
    }
  }
}
