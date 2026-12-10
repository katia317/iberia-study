import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoute, switchLanguagePath } from '../js/routes.js';
import { createFlashcards } from '../js/flashcards.js';

test('legacy bookmarks resolve to Spanish and preserve levels', () => {
  for (const [oldPath, path] of [
    ['#/dict', '/es/dict'], ['#/vocab', '/es/vocab'],
    ['#/vocab/c1', '/es/vocab/C1'], ['#/dele/B2', '/es/dele/B2'],
  ]) assert.equal(resolveRoute(oldPath).path, path);
});

test('Portuguese routes stay in their language and reject Spanish courses', () => {
  assert.deepEqual(resolveRoute('#/pt/vocab/basic'), { lang: 'pt', view: 'vocab', level: 'basic', path: '/pt/vocab/basic' });
  for (const path of ['#/pt/dele', '#/pt/dele/B2', '#/pt/vocab/C1', '#/pt/unknown']) {
    assert.equal(resolveRoute(path).path, '/pt/dict');
  }
  assert.equal(resolveRoute('#/es/vocab/basic').path, '/es/dict');
  assert.equal(resolveRoute('#/es/dele/C2').path, '/es/dict');
});

test('switching languages preserves the tool but never copies a Spanish level', () => {
  assert.equal(switchLanguagePath(resolveRoute('#/es/dict'), 'pt'), '/pt/dict');
  assert.equal(switchLanguagePath(resolveRoute('#/es/vocab/C2'), 'pt'), '/pt/vocab');
  assert.equal(switchLanguagePath(resolveRoute('#/pt/vocab/basic'), 'es'), '/es/vocab');
  assert.equal(switchLanguagePath(resolveRoute('#/es/dele/B2'), 'pt'), '/pt/dict');
});

test('canonical routes handle case, trailing slashes, and unknown links', () => {
  assert.equal(resolveRoute('#/PT/DICT/').path, '/pt/dict');
  for (const lang of ['es', 'pt']) {
    assert.deepEqual(resolveRoute(`#/${lang}`), { lang, view: 'dict', level: null, path: `/${lang}/dict` });
    assert.equal(switchLanguagePath(resolveRoute('#/'), lang), `/${lang}/dict`);
  }
  assert.equal(resolveRoute('').path, '/');
  assert.equal(resolveRoute('#/unknown').path, '/');
});

function setupCards(lang, store, id = 'same-id') {
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  const root = { innerHTML: '', onclick: null };
  const controller = createFlashcards({
    data: { lang, title: 'Test', words: [{ id, [lang]: lang === 'es' ? 'hola' : 'olá', zh: '你好', [`example_${lang}`]: 'Example' }] },
    root,
  });
  const click = (selector, dataset) => root.onclick({ target: { closest: (target) => target === selector ? { dataset } : null } });
  return { root, controller, click };
}

test('Spanish inherits old progress, Portuguese starts fresh, and writes are isolated', () => {
  const legacy = JSON.stringify({ 'same-id': { ease: 2.3, interval: 3, due: '2000-01-01', reps: 5, lapses: 0 } });
  const store = new Map([['iberia-srs-v1', legacy]]);
  const es = setupCards('es', store);
  assert.match(es.root.innerHTML, /已较熟 1/);
  es.click('[data-action]', { action: 'flip' });
  es.click('[data-grade]', { grade: '3' });
  assert.equal(JSON.parse(store.get('iberia-srs-es-v1'))['same-id'].reps, 6);
  const spanishProgress = store.get('iberia-srs-es-v1');
  es.controller.destroy();
  const pt = setupCards('pt', store);
  assert.match(pt.root.innerHTML, /已较熟 0/);
  assert.match(pt.root.innerHTML, /葡→中/);
  assert.match(pt.root.innerHTML, /olá/);
  assert.doesNotMatch(pt.root.innerHTML, /undefined|hola|西→中/);
  pt.click('[data-action]', { action: 'flip' });
  pt.click('[data-grade]', { grade: '2' });
  assert.equal(JSON.parse(store.get('iberia-srs-pt-v1'))['same-id'].reps, 1);
  assert.equal(store.get('iberia-srs-es-v1'), spanishProgress);
  assert.equal(store.get('iberia-srs-v1'), legacy);
  pt.controller.destroy();
  const reopened = setupCards('pt', store);
  assert.match(reopened.root.innerHTML, /今日待复习 0/);
  assert.match(reopened.root.innerHTML, /今日复习已完成/);
  assert.doesNotMatch(reopened.root.innerHTML, /class="flash-card/);
  reopened.controller.destroy();
  const fresh = setupCards('pt', new Map());
  fresh.click('[data-dir]', { dir: 'zh-pt' });
  assert.match(fresh.root.innerHTML, /中 → 葡/);
  assert.match(fresh.root.innerHTML, /你好/);
  fresh.controller.destroy();
});

test('vocabulary feedback has three choices and easy cards receive a longer interval', () => {
  for (const [grade, interval] of [[0, 0], [2, 1], [3, 3]]) {
    const store = new Map();
    const cards = setupCards('pt', store);
    cards.click('[data-grade]', { grade: String(grade) });
    assert.equal(store.size, 0, 'grading is unavailable before revealing the answer');
    cards.click('[data-action]', { action: 'flip' });
    assert.match(cards.root.innerHTML, />不认识</);
    assert.match(cards.root.innerHTML, />认识</);
    assert.match(cards.root.innerHTML, />简单</);
    assert.doesNotMatch(cards.root.innerHTML, /困难|忘记|data-grade="1"/);
    cards.click('[data-grade]', { grade: '1' });
    assert.equal(store.size, 0, 'removed grade cannot update progress');
    cards.click('[data-grade]', { grade: String(grade) });
    const saved = JSON.parse(store.get('iberia-srs-pt-v1'))['same-id'];
    assert.equal(saved.interval, interval);
    assert.equal(saved.lastGrade, grade);
    cards.controller.destroy();
  }
});

test('an existing Spanish-specific record takes priority over legacy progress', () => {
  const store = new Map([
    ['iberia-srs-v1', JSON.stringify({ 'same-id': { reps: 5, due: '2000-01-01' } })],
    ['iberia-srs-es-v1', '{}'],
  ]);
  const cards = setupCards('es', store);
  assert.match(cards.root.innerHTML, /已较熟 0/);
  cards.controller.destroy();
});
