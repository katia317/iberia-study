#!/usr/bin/env python3
"""Convert Portuguese dictionary definitions to Simplified Chinese in place.

Install scripts/requirements.txt, then run this script with the same Python.
Portuguese headwords, spelling, punctuation and accents are preserved.
"""

import json
import re
from pathlib import Path

from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
HAN = r"\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\U00020000-\U000323af"
CONVERTER = OpenCC("t2s")
# Use conservative Traditional-to-Simplified conversion. Only normalize 著 in
# unambiguous aspect/attachment contexts; retain 著作、显著、原著、土著, etc.
ZHE_AFTER = re.compile(r"(看|望|盼|等|跟|随|沿|顺|朝|接|穿|拿|握|持|抱|带|戴|背|提|举|扶|依|靠|坐|站|躺|走|跑|活|挂|听|说|写|读|念|想|笑|哭|忍受|保持|意味着|标志|象征|附|黏|粘|执)著(?![作名称述书录籍者文])")


def simplify_run(text: str) -> str:
    # Some mixed-script phrases need another pass after their surrounding characters change.
    for _ in range(4):
        converted = CONVERTER.convert(text).replace("髙", "高")
        converted = ZHE_AFTER.sub(r"\1着", converted)
        if converted == text:
            return converted
        text = converted
    raise ValueError(f"Chinese conversion did not stabilize: {text}")


def simplify_definition(text: str) -> str:
    # MDX export contains mixed CR/LF and large runs of blank lines.
    text = "\n".join(line.strip() for line in text.splitlines() if line.strip())
    text = re.sub(rf"(?<=[{HAN}])[ \t]+(?=[{HAN}])", "", text)
    # Restrict conversion to Chinese runs to preserve Portuguese spelling and punctuation.
    return re.sub(rf"[{HAN}]+", lambda match: simplify_run(match[0]), text)


def main() -> None:
    path = ROOT / "data/mdx-pt-zh.json"
    entries = json.loads(path.read_text(encoding="utf-8"))
    changed = 0
    for entry in entries:
        original = entry["d"]
        converted = simplify_definition(original)
        non_chinese = rf"[{HAN}\s]"
        if re.sub(non_chinese, "", original) != re.sub(non_chinese, "", converted):
            raise ValueError(f"Non-Chinese text changed: {entry['h']}")
        changed += original != converted
        entry["d"] = converted
    path.write_text(json.dumps(entries, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Converted {changed:,} of {len(entries):,} entries: {path}")


if __name__ == "__main__":
    main()
