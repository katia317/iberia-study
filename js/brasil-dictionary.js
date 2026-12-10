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

export function renderPortugueseSources(brasil) {
  return `<nav class="dictionary-sources" aria-label="选择葡语词典">
    <a href="#/pt/dict" ${!brasil ? 'aria-current="page"' : ""}>红葡汉词典</a>
    <a href="#/pt/dict/brasil" ${brasil ? 'aria-current="page"' : ""}>巴西口语与新词 <span lang="pt-BR">Brasil</span></a>
  </nav>`;
}

export function renderBrazilEntry(entry, sources) {
  const links = entry.sources.map((key) => sources[key]).filter(Boolean).filter((source) => /^https:\/\//.test(source.url));
  return `<article class="entry brasil-entry" data-head="${escapeHtml(entry.head)}">
    <div class="brasil-entry-top"><span class="brasil-category">${escapeHtml(brazilCategories[entry.category])}</span>
      <span class="brasil-register ${entry.register === "粗俗·慎用" ? "is-vulgar" : ""}">${escapeHtml(entry.register)}</span></div>
    <div class="brasil-entry-title"><h2 lang="pt-BR">${escapeHtml(entry.head)}</h2><span>${escapeHtml(entry.pos)}</span></div>
    <p class="brasil-summary">${escapeHtml(entry.summary)}</p>
    <p class="brasil-region">${escapeHtml(entry.regionLabel)}</p>
    <ol class="brasil-senses">${entry.senses.map((sense) => `<li><p>${escapeHtml(sense.zh)}</p>
      ${sense.examples.map((example) => `<div class="brasil-example"><p lang="pt-BR">${escapeHtml(example.pt)}</p><p>${escapeHtml(example.zh)}</p></div>`).join("")}</li>`).join("")}</ol>
    <p class="brasil-usage"><strong>怎么用</strong>${escapeHtml(entry.note)}</p>
    <details class="brasil-sources"><summary>词义参考 · ${links.length} 个来源</summary>
      <ul>${links.map((source) => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)} ↗</a></li>`).join("")}</ul>
    </details>
  </article>`;
}

export function mountBrazilDictionary({ root, loadData, isCurrent }) {
  const events = new AbortController();
  let active = true;
  let data = null;
  let visible = 12;
  let loading = false;
  root.innerHTML = `<div class="page-head brasil-page-head">
    <p class="eyebrow" lang="pt-BR">DO BRASIL, DO DIA A DIA</p>
    <h1>巴西口语与新词</h1><p>听懂巴西剧里的言外之意，也读懂街头、聊天与网络里的新表达。</p></div>
    ${renderPortugueseSources(true)}
    <div class="brasil-toolbar">
      <label class="search-box"><span aria-hidden="true">⌕</span><input id="brasil-q" type="search" aria-label="搜索巴西口语与新词" placeholder="试：porra / trem / 尴尬 / 米纳斯" autocomplete="off"></label>
      <label class="brasil-filter">代表地区<select id="brasil-region"><option value="">全部地区</option>${Object.entries(brazilRegions).map(([key, label]) => `<option value="${key}">${label}</option>`).join("")}</select></label>
      <label class="brasil-filter">表达类别<select id="brasil-category"><option value="">全部类别</option>${Object.entries(brazilCategories).map(([key, label]) => `<option value="${key}">${label}</option>`).join("")}</select></label>
    </div>
    <div class="brasil-suggestions"><span>先听懂这些</span>${["porra", "trem", "égua", "oxente", "tankar"].map((word) => `<button type="button" data-brasil-query="${word}" lang="pt-BR">${word}</button>`).join("")}</div>
    <details class="brasil-editor-note"><summary>关于地区、例句与新词</summary><p>地区表示代表性用法，词语也可能跨地区流通。中文释义与例句由本站编写，例句不是剧集台词；“新词”含近年流行及旧词新义，不代表今年才出现。</p></details>
    <div class="brasil-status-row"><p id="brasil-status" class="hint" role="status">正在加载口语词典…</p><button type="button" class="brasil-clear" data-brasil-clear hidden>清除筛选</button></div>
    <div id="brasil-results" class="results brasil-results"></div><div id="brasil-more" class="brasil-more"></div>`;
  const input = root.querySelector("#brasil-q");
  const region = root.querySelector("#brasil-region");
  const category = root.querySelector("#brasil-category");
  const status = root.querySelector("#brasil-status");
  const results = root.querySelector("#brasil-results");
  const more = root.querySelector("#brasil-more");
  const clear = root.querySelector("[data-brasil-clear]");
  function render() {
    if (!data || !active || !isCurrent()) return;
    const matched = searchBrazil(data.entries, { query: input.value, region: region.value, category: category.value });
    clear.hidden = !input.value && !region.value && !category.value;
    status.textContent = `${data.entries.length} 个词条 · 找到 ${matched.length} 条 · 已显示 ${Math.min(visible, matched.length)} 条`;
    results.innerHTML = matched.length ? matched.slice(0, visible).map((entry) => renderBrazilEntry(entry, data.sources)).join("")
      : '<div class="empty">没有匹配的表达。可以试试葡语词形或中文意思，或清除地区、类别筛选。</div>';
    more.innerHTML = matched.length > visible ? '<button class="btn btn-secondary" type="button" data-brasil-more>再看 12 条</button>' : "";
  }
  async function load() {
    if (loading) return;
    loading = true;
    status.textContent = "正在加载口语词典…";
    try {
      const loaded = await loadData();
      if (!active || !isCurrent()) return;
      data = loaded;
      render();
    } catch {
      if (!active || !isCurrent()) return;
      status.textContent = "口语词典暂时无法加载，请重试。";
      results.innerHTML = '<button type="button" class="btn btn-secondary" data-brasil-retry>重新加载词典</button>';
    } finally { loading = false; }
  }
  function update() { visible = 12; render(); }
  input.addEventListener("input", update, { signal: events.signal });
  region.addEventListener("change", update, { signal: events.signal });
  category.addEventListener("change", update, { signal: events.signal });
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-brasil-query")) {
      input.value = button.dataset.brasilQuery; region.value = ""; category.value = ""; update(); input.focus();
    } else if (button.hasAttribute("data-brasil-clear")) {
      input.value = ""; region.value = ""; category.value = ""; update(); input.focus();
    } else if (button.hasAttribute("data-brasil-more")) { visible += 12; render(); }
    else if (button.hasAttribute("data-brasil-retry")) load();
  }, { signal: events.signal });
  load();
  return { destroy() { active = false; events.abort(); } };
}
