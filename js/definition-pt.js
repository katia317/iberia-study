const PARTS_OF_SPEECH = {
  "s.m": "阳性名词", "s.f": "阴性名词", "s.2gén": "通性名词", "s.2gên": "通性名词",
  "s": "名词", "v.t": "及物动词", "v.i": "不及物动词", "v.r": "代词式动词",
  "v": "动词", "adj": "形容词", "adv": "副词", "prep": "介词", "conj": "连词",
  "interj": "感叹词", "pron": "代词", "art": "冠词", "num": "数词", "loc": "短语",
};

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function partOfSpeech(line) {
  const codes = line.split(/\s*[,，;；]\s*|\s+e\s+/i)
    .map((code) => code.replace(/\s/g, "").replace(/\.+$/, "").toLowerCase());
  if (!codes.length || codes.some((code) => !PARTS_OF_SPEECH[code])) return null;
  return codes.map((code) => PARTS_OF_SPEECH[code]).join(" / ");
}

// Keep uncertain source text as notes rather than discarding or rewriting it.
export function parseDefinitionPt(entry) {
  const lines = String(entry.d || "").split(/\r?\n|\r/).map((line) => line.trim()).filter(Boolean);
  const head = String(entry.h || "");
  const pronunciation = [];
  if (lines[0] === head) lines.shift();
  else if (head && lines[0]?.startsWith(`${head} `)) {
    const suffix = lines[0].slice(head.length).trim();
    if (/^\([^()\p{Script=Han}]+\)$/u.test(suffix)) {
      pronunciation.push(suffix);
      lines.shift();
    }
  }
  while (lines[0]?.length < 30 && /^\([^()\p{Script=Han}]+\)$/u.test(lines[0])) {
    pronunciation.push(lines.shift());
  }
  const sections = [];
  let section = null;
  let sense = null;
  function ensureSense() {
    if (!section) {
      section = { code: "", label: "", senses: [] };
      sections.push(section);
    }
    if (!sense) {
      sense = { number: null, meaning: "", examples: [], notes: [] };
      section.senses.push(sense);
    }
    return sense;
  }

  for (const line of lines) {
    const label = partOfSpeech(line);
    if (label) {
      section = { code: line, label, senses: [] };
      sections.push(section);
      sense = null;
      continue;
    }
    if (/^例\s*[:：]?$/.test(line)) continue;
    const numbered = line.match(/^[（(](\d{1,3})[）)]\s*(.*)$/);
    if (numbered) {
      ensureSense();
      // Reuse a completely empty initial sense when the first numbered meaning begins.
      if (sense.meaning || sense.examples.length || sense.notes.length || sense.number !== null) {
        sense = { number: null, meaning: "", examples: [], notes: [] };
        section.senses.push(sense);
      }
      sense.number = numbered[1];
      sense.meaning = numbered[2];
      continue;
    }
    ensureSense();
    let chineseAt = line.search(/\p{Script=Han}/u);
    const prefix = chineseAt < 0 ? line : line.slice(0, chineseAt);
    if (/[\p{Script=Latin}〜～]/u.test(prefix)) {
      // A bracket that introduces Chinese context belongs with the translation.
      if (chineseAt >= 0) {
        const bracket = prefix.match(/[（(【\[]\s*$/);
        if (bracket) chineseAt = bracket.index;
      }
      sense.examples.push({
        pt: chineseAt < 0 ? line : line.slice(0, chineseAt).trim(),
        zh: chineseAt < 0 ? "" : line.slice(chineseAt).trim(),
      });
    } else {
      const lastExample = sense.examples.at(-1);
      if (lastExample && !lastExample.zh) lastExample.zh = line;
      else if (!sense.meaning && !sense.examples.length) sense.meaning = line;
      else sense.notes.push(line);
    }
  }
  return { pronunciation, sections };
}

export function renderDefinitionPt(entry) {
  const { pronunciation, sections } = parseDefinitionPt(entry);
  return `<div class="pt-definition" lang="zh-Hans">
    ${pronunciation.map((note) => `<p class="pt-pronunciation" lang="pt">${escapeHtml(note)}</p>`).join("")}
    ${sections.map((section) => `<section class="pt-definition-section">
      ${section.code ? `<h3 class="pt-pos-heading"><span class="pt-pos-code" lang="pt">${escapeHtml(section.code)}</span>${escapeHtml(section.label)}</h3>` : ""}
      <div class="pt-senses">${section.senses.map((sense) => `<div class="pt-sense ${sense.number === null ? "unnumbered" : ""}">
        ${sense.number !== null ? `<span class="pt-sense-number">${escapeHtml(sense.number)}</span>` : ""}
        <div class="pt-sense-content">
          ${sense.meaning ? `<p class="pt-meaning">${escapeHtml(sense.meaning)}</p>` : ""}
          ${sense.examples.length ? `<div class="pt-examples">${sense.examples.map((example) => `<div class="pt-example">
            <p class="pt-example-source" lang="pt">${escapeHtml(example.pt)}</p>
            ${example.zh ? `<p class="pt-example-translation">${escapeHtml(example.zh)}</p>` : ""}
          </div>`).join("")}</div>` : ""}
          ${sense.notes.map((note) => `<p class="pt-definition-note">${escapeHtml(note)}</p>`).join("")}
        </div>
      </div>`).join("")}</div>
    </section>`).join("")}
  </div>`;
}
