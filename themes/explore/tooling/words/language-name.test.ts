// The names of the languages of the voices, those that a game gets later too.
// Run: node --test 'tooling/**/*.test.ts'
import assert from "node:assert/strict";
import { test } from "node:test";
import { languageName } from "../../src/lib/language-name.ts";

test("a language is called what its speakers call it", () => {
  const names = ["en_us", "de_de", "pt_br", "ko_kr", "vi_vn", "ar_ae"].map(languageName);
  assert.deepEqual(names, ["English", "Deutsch", "Português", "한국어", "Tiếng Việt", "العربية"]);
  assert.deepEqual(["es_es", "es_mx"].map(languageName), [
    "Español de España",
    "Español de México",
  ]);
  assert.equal(languageName("zh_cn"), "简体中文");
});

test("a second one of a language says for which country it is", () => {
  const names = ["en_us", "en_gb", "pt_br", "pt_pt", "zh_cn", "zh_sg", "zh_tw"].map(languageName);
  assert.equal(new Set(names).size, names.length);
});
