import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { portugueseLevels } from '../js/vocab-pt.js';
import { resolveRoute } from '../js/routes.js';

test('all four Celpe-Bras levels have complete, distinct Brazilian Portuguese decks', async () => {
  assert.deepEqual(portugueseLevels.map((l) => l.name), ['Intermediário', 'Intermediário Superior', 'Avançado', 'Avançado Superior']);
  const ids = new Set();
  const heads = new Set();
  for (const level of portugueseLevels) {
    const deck = JSON.parse(await readFile(new URL(`../data/vocab-pt-${level.id}.json`, import.meta.url), 'utf8'));
    assert.equal(deck.level, level.id);
    assert.equal(deck.level_name, level.name);
    assert.equal(deck.lang, 'pt');
    assert.equal(deck.variant, 'pt-BR');
    assert.equal(deck.words.length, 60);
    assert.match(deck.curation, /本站/);
    assert.match(deck.source_url, /^https:\/\/www.gov.br\/inep\//);
    for (const word of deck.words) {
      for (const field of ['id', 'pt', 'zh', 'pos', 'example_pt', 'example_zh']) assert.ok(word[field]?.trim(), `${level.id}: missing ${field}`);
      assert.ok(word.tags.length);
      assert.match(word.zh, /\p{Script=Han}/u);
      assert.match(word.example_zh, /\p{Script=Han}/u);
      assert.ok(!ids.has(word.id), `duplicate id: ${word.id}`);
      assert.ok(!heads.has(word.pt), `duplicate headword: ${word.pt}`);
      ids.add(word.id);
      heads.add(word.pt);
    }
  }
  assert.equal(ids.size, 240);
});

test('Celpe-Bras deep links and the original basic deck stay reachable', () => {
  for (const level of [...portugueseLevels.map((l) => l.id), 'basic']) {
    assert.deepEqual(resolveRoute(`#/pt/vocab/${level}`), { lang: 'pt', view: 'vocab', level, path: `/pt/vocab/${level}` });
    if (level !== 'basic') assert.equal(resolveRoute(`#/es/vocab/${level}`).path, '/es/dict');
  }
  assert.equal(resolveRoute('#/pt/vocab/AVANCADO-SUPERIOR').level, 'avancado-superior');
  assert.equal(resolveRoute('#/pt/vocab/b2').path, '/pt/dict');
});
