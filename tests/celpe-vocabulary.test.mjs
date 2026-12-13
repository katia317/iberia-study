import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { portugueseLevels } from '../js/vocab-pt.js';
import { resolveRoute } from '../js/routes.js';
import { createFlashcards } from '../js/flashcards.js';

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
    assert.equal(deck.words.length, 300);
    assert.equal(deck.words.length, level.count);
    assert.match(deck.curation, /本站/);
    assert.match(deck.source_url, /^https:\/\/www.gov.br\/inep\//);
    for (const word of deck.words) {
      for (const field of ['id', 'pt', 'zh', 'pos']) assert.ok(word[field]?.trim(), `${level.id}: missing ${field}`);
      assert.ok((word.example_pt?.trim() && word.example_zh?.trim()) || word.collocation?.trim(), `${word.id}: missing usage`);
      assert.ok(word.tags.length);
      assert.match(word.zh, /\p{Script=Han}/u);
      if (word.example_pt) assert.match(word.example_zh, /\p{Script=Han}/u);
      assert.ok(!ids.has(word.id), `duplicate id: ${word.id}`);
      assert.ok(!heads.has(word.pt), `duplicate headword: ${word.pt}`);
      ids.add(word.id);
      heads.add(word.pt);
    }
  }
  assert.equal(ids.size, 1200);
});

test('Celpe-Bras deep links stay reachable and the retired basic deck redirects', () => {
  for (const level of portugueseLevels.map((l) => l.id)) {
    assert.deepEqual(resolveRoute(`#/pt/vocab/${level}`), { lang: 'pt', view: 'vocab', level, path: `/pt/vocab/${level}` });
    assert.equal(resolveRoute(`#/es/vocab/${level}`).path, '/es/dict');
  }
  assert.deepEqual(resolveRoute('#/pt/vocab/basic'), { lang: 'pt', view: 'vocab', level: null, path: '/pt/vocab' });
  assert.equal(resolveRoute('#/pt/vocab/AVANCADO-SUPERIOR').level, 'avancado-superior');
  assert.equal(resolveRoute('#/pt/vocab/b2').path, '/pt/dict');
});

test('expanded cards show their collocations and keep existing review progress', async () => {
  const deck = JSON.parse(await readFile(new URL('../data/vocab-pt-intermediario.json', import.meta.url), 'utf8'));
  const saved = Object.fromEntries(deck.words.slice(0, 60).map(word => [word.id,
    { ease: 2.3, interval: 30, due: '2099-01-01', reps: 5, lapses: 0 }]));
  const store = new Map([['iberia-srs-pt-v1', JSON.stringify(saved)]]);
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  const root = { innerHTML: '', onclick: null };
  const controller = createFlashcards({ data: deck, root });
  assert.match(root.innerHTML, /词库 300 词 · 今日待复习 240 · 已较熟 60/);
  const click = (action, dataset) => root.onclick({ target: { closest: selector => selector === action ? { dataset } : null } });
  click('[data-action]', { action: 'flip' });
  assert.match(root.innerHTML, /常用搭配/);
  assert.ok(deck.words.slice(60).some(word => root.innerHTML.includes(word.collocation)));
  assert.doesNotMatch(root.innerHTML, /undefined/);
  click('[data-grade]', { grade: '3' });
  const after = JSON.parse(store.get('iberia-srs-pt-v1'));
  for (const word of deck.words.slice(0, 60)) assert.deepEqual(after[word.id], saved[word.id]);
  controller.destroy();
});
