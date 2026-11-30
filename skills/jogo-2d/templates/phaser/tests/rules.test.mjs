// Testes sem navegador: idiomas, regras e progresso salvo.
import assert from "node:assert/strict";
import { LOCALES } from "../src/locales.js";
import { levelFor, starPoints, hazardConfig, STARS_PER_LEVEL } from "../src/rules.js";

// localStorage mínimo para storage.js em Node.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
};
const { sanitizeProgress, loadSave, storeSave } = await import("../src/storage.js");

let count = 0;
const test = (name, fn) => {
  fn();
  count++;
  console.log(`ok - ${name}`);
};

const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

test("inglês e espanhol têm as mesmas chaves, listas e variáveis do português", () => {
  const base = LOCALES.pt;
  for (const lang of ["en", "es"]) {
    const other = LOCALES[lang];
    assert.deepEqual(Object.keys(other).sort(), Object.keys(base).sort(), `chaves de ${lang}`);
    for (const [key, value] of Object.entries(base)) {
      const translated = other[key];
      assert.equal(typeof translated, typeof value, `${lang}.${key}: tipo`);
      if (Array.isArray(value)) {
        assert.equal(translated.length, value.length, `${lang}.${key}: tamanho da lista`);
        value.forEach((item, i) => assert.equal(vars(translated[i]), vars(item), `${lang}.${key}[${i}]: variáveis`));
      } else if (typeof value === "string") {
        assert.equal(vars(translated), vars(value), `${lang}.${key}: variáveis`);
        assert.ok(translated.trim(), `${lang}.${key}: vazio`);
      }
    }
    assert.equal(other["doc.title"], base["doc.title"], "o título do jogo fica em português");
  }
});

test("fases, pontos e perigos crescem com o progresso", () => {
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(STARS_PER_LEVEL), 2);
  assert.ok(starPoints(3) > starPoints(1));
  assert.ok(hazardConfig(5).count > hazardConfig(1).count);
  assert.ok(hazardConfig(99).speed <= 420);
});

test("progresso salvo aceita só dados válidos", () => {
  assert.deepEqual(sanitizeProgress({ level: 3, score: 120, stars: 25 }), { level: 3, score: 120, stars: 25 });
  assert.equal(sanitizeProgress({ level: 0, score: 1, stars: 1 }), null);
  assert.equal(sanitizeProgress("lixo"), null);
  const save = loadSave();
  save.best = 500;
  save.progress = { level: 2, score: 40, stars: 12 };
  storeSave(save);
  assert.equal(loadSave().best, 500);
  assert.equal(loadSave().progress.level, 2);
});

console.log(`${count} testes ok`);
