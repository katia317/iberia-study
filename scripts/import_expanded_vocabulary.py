"""Import the reviewed offline vocabulary without changing existing SRS identifiers."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DRAFTS = ROOT / '.local/documents-20261210'
OFFICIAL_SOURCE = 'https://www.gov.br/inep/pt-br/acesso-a-informacao/perguntas-frequentes-1/certificado-de-proficiencia-em-lingua-portuguesa-para-estrangeiros-celpe-bras'


def main():
    decks = json.loads((DRAFTS / 'celpe-expanded.json').read_text())
    for level, deck in decks.items():
        path = ROOT / f'data/vocab-pt-{level}.json'
        original = json.loads(path.read_text())
        old_ids = {w['pt']: w['id'] for w in original['words']}
        assert len(deck['words']) == 300
        deck['level_name'] = original['level_name']
        deck['source_url'] = OFFICIAL_SOURCE
        for word in deck['words']:
            if word['pt'] in old_ids:
                assert word['id'] == old_ids[word['pt']]
            word.setdefault('tags', [word['topic']] if word.get('topic') else [])
            word.pop('origin', None)
            word.pop('topic', None)
        path.write_text(json.dumps(deck, ensure_ascii=False, indent=2) + '\n')

    slang = json.loads((DRAFTS / 'slang-expanded.json').read_text())
    assert len(slang['entries']) == 200
    for entry in slang['entries']:
        entry.pop('origin', None)
        entry['regions'] = ['brasil' if r in ['geral', 'internet'] else r for r in entry['regions']]
        if entry['category'] == 'internet':
            entry['category'] = 'digital'
    slang['editorialNote'] = '词义参照所列辞书与地区资料；简体中文释义、用法提示及教学例句为本站编写，非剧集台词。地区标签不表示排他分布。当代词包含已流行多年的词和旧词新义。'
    (ROOT / 'data/dictionary-pt-brasil.json').write_text(json.dumps(slang, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
