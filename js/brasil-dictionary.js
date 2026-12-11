export const brazilRegions = {
  brasil: "巴西各地", norte: "北部", nordeste: "东北部",
  "centro-oeste": "中西部", sudeste: "东南部", sul: "南部",
};
export const brazilCategories = {
  cotidiano: "日常口语", regional: "地域表达", palavroes: "粗口与情绪", digital: "网络与新词",
};

function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function normalizeBrazil(text) {
  return String(text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘']/g, "").replace(/[!?.,;:]/g, " ").replace(/\s+/g, " ").trim();
}

export function searchBrazil(entries, { query = "", region = "", category = "" } = {}) {
  const q = normalizeBrazil(query);
  return entries.filter((entry) => (!region || entry.regions.includes(region)) && (!category || entry.category === category))
    .map((entry, order) => {
      const head = normalizeBrazil(entry.head);
      const aliases = (entry.aliases || []).map(normalizeBrazil);
      const rest = normalizeBrazil([entry.summary, entry.regionLabel, entry.register, entry.note,
        ...entry.regions.map((key) => brazilRegions[key]), brazilCategories[entry.category],
        ...entry.senses.flatMap((sense) => [sense.zh, ...sense.examples.flatMap((example) => [example.pt, example.zh])])].join(" "));
      const score = !q ? 1 : head === q ? 100 : aliases.includes(q) ? 95
        : head.startsWith(q) || aliases.some((alias) => alias.startsWith(q)) ? 80
          : head.includes(q) || aliases.some((alias) => alias.includes(q)) ? 65 : rest.includes(q) ? 30 : 0;
      return { entry, score, order };
    }).filter((item) => item.score).sort((a, b) => b.score - a.score || a.order - b.order).map((item) => item.entry);
}

export function renderBrazilEntry(entry, sources, { embedded = false } = {}) {
  const links = entry.sources.map((key) => sources[key]).filter(Boolean).filter((source) => /^https:\/\//.test(source.url));
  const tag = embedded ? "section" : "article";
  return `<${tag} class="${embedded ? "brasil-supplement" : "entry"} brasil-entry" data-head="${escapeHtml(entry.head)}">
    <div class="brasil-entry-top"><span class="brasil-category">${escapeHtml(brazilCategories[entry.category])}</span>
      <span class="brasil-register ${entry.register === "粗俗·慎用" ? "is-vulgar" : ""}">${escapeHtml(entry.register)}</span></div>
    <div class="brasil-entry-title">${embedded ? '<h3>巴西口语与新词</h3>' : `<h2 lang="pt-BR">${escapeHtml(entry.head)}</h2>`}<span>${escapeHtml(entry.pos)}</span></div>
    <p class="brasil-summary">${escapeHtml(entry.summary)}</p>
    <p class="brasil-region">${escapeHtml(entry.regionLabel)}</p>
    <ol class="brasil-senses">${entry.senses.map((sense) => `<li><p>${escapeHtml(sense.zh)}</p>
      ${sense.examples.map((example) => `<div class="brasil-example"><p lang="pt-BR">${escapeHtml(example.pt)}</p><p>${escapeHtml(example.zh)}</p></div>`).join("")}</li>`).join("")}</ol>
    <p class="brasil-usage"><strong>怎么用</strong>${escapeHtml(entry.note)}</p>
    <details class="brasil-sources"><summary>词义参考 · ${links.length} 个来源</summary>
      <ul>${links.map((source) => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)} ↗</a></li>`).join("")}</ul>
    </details>
  </${tag}>`;
}
