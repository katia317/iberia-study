import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchBrazil, renderBrazilEntry, brazilRegions, brazilCategories } from '../js/brasil-dictionary.js';
import { resolveRoute } from '../js/routes.js';
import { mergePortugueseDictionary, searchDictionary, renderEntry } from '../js/dictionary.js';

const data = JSON.parse(readFileSync(new URL('../data/dictionary-pt-brasil.json', import.meta.url), 'utf8'));

test('Brazilian entries have unique ids, sourced senses and bilingual examples', () => {
  assert.equal(data.entries.length, 200);
  assert.equal(new Set(data.entries.map(e => e.id)).size, data.entries.length);
  assert.equal(new Set(data.entries.map(e => e.head)).size, data.entries.length);
  for (const entry of data.entries) {
    for (const key of ['head', 'summary', 'pos', 'regionLabel', 'register', 'note']) assert.ok(entry[key], `${entry.id}: ${key}`);
    assert.ok(entry.category in brazilCategories);
    assert.ok(entry.regions.length && entry.regions.every(region => region in brazilRegions));
    assert.ok(entry.sources.length && entry.sources.every(key => /^https:\/\//.test(data.sources[key]?.url)));
    assert.ok(entry.senses.length && entry.senses.every(sense => sense.zh && sense.examples.length && sense.examples.every(e => e.pt && e.zh)));
  }
  for (const region of ['norte', 'nordeste', 'centro-oeste', 'sudeste', 'sul']) {
    assert.ok(searchBrazil(data.entries, { region }).length >= 5, region);
  }
});

test('search prioritizes Portuguese headwords, handles accents and aliases, and supports Chinese meanings', () => {
  for (const [query, head] of [['porra!', 'porra'], [' TREM ', 'trem'], ['egua', 'égua'], ['oxe', 'oxente'], ['guria', 'guri / guria'], ['pai d’égua', "pai d'égua"], ['paidegua', "pai d'égua"], ['não tanko', 'tankar']]) {
    assert.equal(searchBrazil(data.entries, { query })[0]?.head, head);
  }
  assert.ok(searchBrazil(data.entries, { query: '米纳斯' }).some(e => e.head === 'trem'));
  assert.ok(searchBrazil(data.entries, { query: '尴尬' }).some(e => e.head === 'cringe'));
  assert.equal(searchBrazil(data.entries, { query: 'does-not-exist' }).length, 0);
});

test('region and category filters combine without leaking unrelated results', () => {
  const matches = searchBrazil(data.entries, { category: 'regional', region: 'sul' });
  assert.ok(matches.some(e => e.head === 'bah'));
  assert.ok(matches.every(e => e.category === 'regional' && e.regions.includes('sul')));
  assert.equal(searchBrazil(data.entries, { query: 'porra', region: 'sul' }).length, 0);
  assert.ok(searchBrazil(data.entries, { category: 'digital' }).some(e => e.head === 'biscoitar'));
});

test('porra and trem retain pragmatic notes, register labels and references', () => {
  const porra = data.entries.find(e => e.head === 'porra');
  const trem = data.entries.find(e => e.head === 'trem');
  assert.equal(porra.register, '粗俗·慎用');
  assert.match(porra.note, /字面/);
  assert.match(trem.note, /火车/);
  const html = renderBrazilEntry(porra, data.sources);
  assert.match(html, /lang="pt-BR"/);
  assert.match(html, /is-vulgar/);
  assert.match(html, /noopener noreferrer/);
  assert.doesNotMatch(html, /<details[^>]* open/);
});

test('entry rendering escapes authored text and rejects non-HTTPS references', () => {
  const entry = { ...data.entries[0], head: '<img src=x onerror=alert(1)>', note: '<script>bad</script>', sources: ['bad'] };
  const html = renderBrazilEntry(entry, { bad: { title: 'bad', url: 'javascript:alert(1)' } });
  assert.doesNotMatch(html, /<img|<script|javascript:/);
  assert.match(html, /&lt;img/);
});

test('old slang bookmarks open the merged Portuguese dictionary', () => {
  assert.deepEqual(resolveRoute('#/pt/dict/brasil'), { lang: 'pt', view: 'dict', level: null, path: '/pt/dict' });
  assert.equal(resolveRoute('#/es/dict/brasil').path, '/es/dict');
  assert.equal(resolveRoute('#/pt/dict').path, '/pt/dict');
  assert.equal(resolveRoute('#/pt/dict/unknown').path, '/pt/dict');
});

test('merging preserves the full dictionary and attaches contemporary senses to the same headword', () => {
  const original = [{ h: 'trem', d: 's.m. 火车' }, { h: 'pô', d: '叹词' }, { h: 'pó', d: 's.m. 粉末' }];
  const merged = mergePortugueseDictionary(original, data);
  assert.equal(original[0].brazilEntries, undefined, 'the source dictionary is not mutated');
  assert.equal(merged.filter(e => e.h === 'trem').length, 1);
  const trem = searchDictionary(merged, 'trem', 'pt')[0];
  assert.equal(trem.d, original[0].d);
  assert.equal(trem.brazilEntries[0].head, 'trem');
  assert.equal(merged.find(e => e.h === 'pô').brazilEntries[0].head, 'pô');
  assert.equal(merged.find(e => e.h === 'pó').brazilEntries, undefined, 'accents distinguish dictionary entries');
  const html = renderEntry(trem, 'pt');
  assert.match(html, /火车/);
  assert.match(html, /东西/);
  assert.match(html, /巴西口语与新词/);
  assert.match(html, /Me passa aquele trem/);
  assert.equal((html.match(/<article\b/g) || []).length, 1);
});

test('one dictionary search includes slang aliases, Chinese meanings, regions and new headwords', () => {
  const merged = mergePortugueseDictionary([{ h: 'trem', d: 's.m. 火车' }], data);
  for (const [query, head] of [['porra!', 'porra'], ['oxe', 'oxente'], ['paidegua', "pai d'égua"], ['hitar', 'hitar'], ['截图', 'printar']]) {
    assert.equal(searchDictionary(merged, query, 'pt')[0]?.h, head, query);
  }
  assert.ok(searchDictionary(merged, '米纳斯', 'pt').some(e => e.h === 'trem'));
  assert.ok(searchDictionary(merged, 'deepfake', 'pt').some(e => e.h === 'deepfake'));
  assert.equal(searchDictionary(merged, '截图', 'es').length, 0, 'Spanish does not search Brazilian senses');
});
