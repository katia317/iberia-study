import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDefinitionPt, renderDefinitionPt } from '../js/definition-pt.js';
import { renderEntry, searchDictionary } from '../js/dictionary.js';
import { parseMorphology } from '../js/morphology.js';

test('Portuguese definitions group senses by part of speech and retain source numbering', () => {
  const parsed = parseDefinitionPt({ h: 'falar', d: 'falar\nv.t.\n(1)说，讲\n(3)讲某种语言\nv.i.\n(1)说话\nv.r.\n交谈' });
  assert.deepEqual(parsed.sections.map((s) => s.label), ['及物动词', '不及物动词', '代词式动词']);
  assert.deepEqual(parsed.sections[0].senses.map((s) => s.number), ['1', '3']);
  assert.equal(parsed.sections[1].senses[0].number, '1');
  assert.equal(parsed.sections[2].senses[0].meaning, '交谈');
});

test('inline and separate-line translations are paired without changing Portuguese accents', () => {
  const parsed = parseDefinitionPt({ h: 'casa', d: 'casa\r\n\ns.f.\n(1)房屋\n〜térrea平房\nO rés-do-chão tem nove casas.\n底层有九间房间\n〜de banho（浴室）' });
  assert.deepEqual(parsed.sections[0].senses[0].examples, [
    { pt: '〜térrea', zh: '平房' },
    { pt: 'O rés-do-chão tem nove casas.', zh: '底层有九间房间' },
    { pt: '〜de banho', zh: '（浴室）' },
  ]);
});

test('pronunciation and unclassified notes remain visible', () => {
  const parsed = parseDefinitionPt({ h: 'saudade', d: 'saudade (a-u)\ns.f.\n(1)怀念\n补充说明\n(2)pl.问候' });
  assert.deepEqual(parsed.pronunciation, ['(a-u)']);
  assert.deepEqual(parsed.sections[0].senses[0].notes, ['补充说明']);
  assert.equal(parsed.sections[0].senses[1].meaning, 'pl.问候');
  assert.deepEqual(parseDefinitionPt({ h: 'ser', d: 'ser\n(ê)\nv.i.\n(1)是' }).pronunciation, ['(ê)']);
});

test('formatted definitions escape imported text instead of rendering HTML', () => {
  const html = renderDefinitionPt({ h: 'test', d: 's.f.\n(1)<script>alert("x")</script>\nPortuguês & chinês中文' });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Português &amp; chinês/);
  assert.match(html, /lang="pt"/);
});

test('simplified Chinese remains searchable and Portuguese layout is isolated from Spanish', () => {
  const pt = { h: 'estudar', d: 'estudar\nv.t.\n(1)学，学习\n〜Matemática学数学' };
  assert.equal(searchDictionary([pt], '学习', 'pt')[0], pt);
  assert.match(renderEntry(pt, 'pt'), /pt-sense-number/);
  const spanish = renderEntry({ h: 'hablar', d: 'vt. 说话，讲话' }, 'es');
  assert.match(spanish, /entry-def/);
  assert.doesNotMatch(spanish, /pt-definition/);
});

test('a plural-only secondary sense does not label a singular Portuguese headword as plural', () => {
  assert.equal(parseMorphology({ h: 'saudade', d: 's.f.\n(1)怀念\n(2)pl.问候' }, 'pt').number, 'singular');
  assert.equal(parseMorphology({ h: 'férias', d: 's.f. pl.\n假期' }, 'pt').number, 'plural');
});
