import {
  searchDictionary,
  renderEntry,
  analyzeQuery,
  buildHeadIndex,
  conjugateEs,
  conjugatePt,
  renderConjugationEs,
  renderConjugationPt,
  mergePortugueseDictionary,
} from "./dictionary.js?v=5";
import { createDeleController } from "./dele.js";
import { createFlashcards } from "./flashcards.js?v=7";
import { languages, resolveRoute, switchLanguagePath } from "./routes.js?v=8";
import { portugueseLevels, celpeBrasSource } from "./vocab-pt.js?v=2";

const app = document.getElementById("app");
const nav = document.querySelector(".nav");
const sectionNav = document.getElementById("section-nav");
let routeVersion = 0;
let dictController = null;

const cache = {
  vocabPt: null,
  ptDecks: {},
  mdxEs: null,
  mdxPt: null,
  deleB2: null,
  deleC1: null,
  vocabB2: null,
  vocabC1: null,
  vocabC2: null,
};

let deleController = null;
let flashController = null;

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`无法加载 ${path}`);
  return res.json();
}

async function getDict(lang) {
  if (lang === "es") {
    cache.mdxEs ??= await loadJson("data/mdx-zh-es.json");
    return cache.mdxEs;
  }
  cache.mdxPt ??= Promise.all([
    loadJson("data/mdx-pt-zh.json?v=4"),
    loadJson("data/dictionary-pt-brasil.json?v=2"),
  ]).then(([entries, brazil]) => mergePortugueseDictionary(entries, brazil))
    .catch((error) => { cache.mdxPt = null; throw error; });
  return cache.mdxPt;
}

async function getDele(level) {
  if (level === "B2") {
    cache.deleB2 ??= await loadJson("data/dele-b2.json");
    return cache.deleB2;
  }
  cache.deleC1 ??= await loadJson("data/dele-c1.json");
  return cache.deleC1;
}

async function getVocab(lang, level) {
  if (lang === "pt") {
    if (level !== "basic") {
      const info = portugueseLevels.find((item) => item.id === level);
      if (!info) throw new Error("未找到该葡语词库");
      cache.ptDecks[level] ??= await loadJson(`data/vocab-pt-${level}.json?v=2`);
      return cache.ptDecks[level];
    }
    cache.vocabPt ??= await loadJson("data/dictionary-zh-pt.json");
    const entries = cache.vocabPt;
    return {
      lang: "pt",
      title: "葡语基础词库",
      words: entries.map((entry) => ({ ...entry, id: `pt-basic-${entry.pt}` })),
    };
  }
  if (level === "B2") {
    cache.vocabB2 ??= await loadJson("data/vocab-b2.json");
    return cache.vocabB2;
  }
  if (level === "C1") {
    cache.vocabC1 ??= await loadJson("data/vocab-c1.json");
    return cache.vocabC1;
  }
  cache.vocabC2 ??= await loadJson("data/vocab-c2.json");
  return cache.vocabC2;
}

function renderNavigation(route) {
  const { lang, view } = route;
  document.body.dataset.language = lang || "all";
  document.title = lang ? `Iberia — ${languages[lang].name}学习` : "Iberia — 西语与葡语学习助手";
  nav.innerHTML = `<a href="#/" ${!lang ? 'class="active" aria-current="page"' : ""}>选择语言</a>` +
    Object.entries(languages).map(([key, value]) =>
      `<a href="#${switchLanguagePath(route, key)}" ${lang === key ? 'class="active" aria-current="true"' : ""}>${value.name}</a>`
    ).join("");
  sectionNav.hidden = !lang;
  sectionNav.innerHTML = lang ? `
    <span class="language-label" lang="${lang}">${languages[lang].native}</span>
    <nav aria-label="${languages[lang].name}学习功能">
      ${[["dict", "词典"], ["vocab", "背单词"], ...(lang === "es" ? [["dele", "DELE 备考"]] : [])]
        .map(([key, label]) => `<a href="#/${lang}/${key}" ${view === key ? 'class="active" aria-current="page"' : ""}>${label}</a>`).join("")}
    </nav>` : "";
  document.querySelector(".site-footer p").textContent = lang === "es"
    ? "Iberia · 西班牙语 · 西汉 / 汉西词典 · 分级背词 · DELE 练习"
    : lang === "pt" ? "Iberia · 葡萄牙语 · 葡汉词典 · 巴西口语 · Celpe-Bras 分级背词"
      : "Iberia · 一起探索西班牙语与葡萄牙语";
}

function destroyControllers() {
  dictController?.destroy();
  dictController = null;
  if (deleController) {
    deleController.destroy();
    deleController = null;
  }
  if (flashController) {
    flashController.destroy();
    flashController = null;
  }
}

function renderHome() {
  app.innerHTML = `
    <section class="hero landing-hero">
      <p class="eyebrow">两种语言，各自探索</p>
      <h1 class="hero-brand">Iberia</h1>
      <h2>今天，想学哪一种语言？</h2>
      <p>选择你的学习空间，从一个新词开始。</p>
    </section>
    <section class="language-grid" aria-label="选择学习语言">
      <a class="language-card language-es" href="#/es/dict">
        <span class="language-code" aria-hidden="true">ES</span>
        <span class="eyebrow" lang="es">Hola · Español</span>
        <h2>西班牙语</h2>
        <p>查词、积累表达，循序准备 DELE。</p>
        <div class="language-features"><span>西汉 / 汉西词典</span><span>B2–C2 背词</span><span>DELE 练习</span></div>
        <span class="language-enter">进入西语学习 <span aria-hidden="true">↗</span></span>
      </a>
      <a class="language-card language-pt" href="#/pt/dict">
        <span class="language-code" aria-hidden="true">PT</span>
        <span class="eyebrow" lang="pt">Olá · Português</span>
        <h2>葡萄牙语</h2>
        <p>从葡汉查词与日常表达，慢慢积累。</p>
        <div class="language-features"><span>葡汉词典</span><span>巴西口语与新词</span><span>Celpe-Bras 背词</span></div>
        <span class="language-enter">进入葡语学习 <span aria-hidden="true">↗</span></span>
      </a>
    </section>
    <p class="landing-note">各自的词库、各自的复习进度。随时切换，按自己的节奏学习。</p>
  `;
}

function renderDictShell(lang) {
  const info = languages[lang];
  app.innerHTML = `
    <div class="page-head dict-page-head">
      <h1>${info.dictionary}</h1>
      <label class="btn btn-secondary upload-btn">
        导入 JSON 词典
        <input id="dict-upload" class="visually-hidden" type="file" accept="application/json,.json" />
      </label>
      <p>识别${info.name}阴阳性与单复数；输入变位形式（如 ${lang === "es" ? "habló" : "falou"}）可回到不定式并显示变位表。</p>
    </div>
    <div class="toolbar">
      <label class="search-box">
        <span aria-hidden="true">⌕</span>
        <input id="dict-q" type="search" aria-label="搜索${info.name}词典" placeholder="试：${info.example}" autocomplete="off" />
      </label>
    </div>
    ${lang === "pt" ? `<div class="brasil-suggestions"><span>已合并巴西口语与新词，试着查</span>${["porra", "trem", "égua", "oxente", "tankar"].map((word) => `<button type="button" data-dict-query="${word}" lang="pt-BR">${word}</button>`).join("")}</div>
    <details class="brasil-editor-note"><summary>关于口语、地域与新词</summary><p>词典包含 200 条巴西口语、地域表达和当代词汇，保留语气说明、双语例句与参考来源。地区表示代表性用法，也可能跨地区流通；教学例句不是剧集台词，当代词包含已流行多年的词和旧词新义。</p></details>` : ""}
    <p class="hint" id="dict-hint" role="status">正在加载完整词典…</p>
    <div id="dict-analysis"></div>
    <div class="results" id="dict-results"></div>
  `;
}

async function mountDictionary(lang, isCurrent) {
  renderDictShell(lang);
  let query = "";
  let customEntries = null;
  let headIndex = null;

  const input = document.getElementById("dict-q");
  const results = document.getElementById("dict-results");
  const analysis = document.getElementById("dict-analysis");
  const hint = document.getElementById("dict-hint");
  const upload = document.getElementById("dict-upload");

  let timer = null;
  let refreshVersion = 0;
  let indexedEntries = null;
  dictController = { destroy() { clearTimeout(timer); refreshVersion += 1; } };

  async function refresh() {
    const version = ++refreshVersion;
    try {
      hint.textContent = !customEntries ? "完整词典较大，首次加载可能需几秒…" : "检索中…";
      const entries = customEntries || (await getDict(lang));
      if (!isCurrent() || version !== refreshVersion) return;
      if (indexedEntries !== entries) {
        headIndex = buildHeadIndex(entries);
        indexedEntries = entries;
      }
      const analysisResult = analyzeQuery(query, lang, entries);
      analysis.innerHTML = `${analysisResult.noticeHtml || ""}${analysisResult.conjugationHtml || ""}`;
      const matched = searchDictionary(entries, query, lang, { verbHits: analysisResult.verbHits });
      const label = customEntries
        ? "已导入"
        : lang === "es" ? "简明西汉汉西" : "葡汉词典 · 红葡汉与巴西口语新词";
      hint.textContent = query
        ? `${label} · 找到 ${matched.length} 条（最多显示 60）`
        : `${label} · 共 ${entries.length.toLocaleString()} 条 · 支持变位识别与阴阳性/单复数`;
      results.innerHTML = matched.length
        ? matched.map((e) => renderEntry(e, lang, headIndex)).join("")
        : `<div class="empty">没有匹配结果，试试更短的关键词或不带变位的词形。</div>`;
    } catch (err) {
      if (!isCurrent() || version !== refreshVersion) return;
      hint.textContent = err.message + "，请刷新重试，或从右上角导入词典。";
      results.innerHTML = "";
      analysis.innerHTML = "";
    }
  }

  function scheduleRefresh() {
    refreshVersion += 1;
    clearTimeout(timer);
    timer = setTimeout(refresh, 140);
  }

  upload.addEventListener("change", async () => {
    const file = upload.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (!isCurrent()) return;
      const data = JSON.parse(text);
      if (!Array.isArray(data)) throw new Error("JSON 需为词条数组");
      customEntries = data.map((item) => {
        if (item && typeof item.h === "string" && typeof item.d === "string") return { h: item.h, d: item.d };
        if (item && typeof item.zh === "string" && typeof item[lang] === "string") return item;
        throw new Error(`词条格式需为 {h,d} 或包含 zh 和 ${lang} 字段，请导入${languages[lang].name}词典`);
      });
      hint.textContent = `已导入 ${customEntries.length} 条：${file.name}`;
      refresh();
    } catch (err) {
      if (isCurrent()) hint.textContent = `导入失败：${err.message}`;
    } finally {
      upload.value = "";
    }
  });

  input.addEventListener("input", () => {
    query = input.value;
    scheduleRefresh();
  });

  app.querySelectorAll("[data-dict-query]").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = query = button.dataset.dictQuery;
      clearTimeout(timer);
      refresh();
      input.focus();
    });
  });

  results.addEventListener("click", (e) => {
    const jump = e.target.closest("[data-jump]");
    if (jump) {
      input.value = jump.dataset.jump;
      query = jump.dataset.jump;
      refresh();
      input.focus();
      return;
    }
    const conjBtn = e.target.closest("[data-conj]");
    if (!conjBtn) return;
    const article = conjBtn.closest(".entry");
    const slot = article?.querySelector(".conj-slot");
    if (!slot) return;
    if (!slot.hidden && slot.dataset.open === conjBtn.dataset.conj) {
      slot.hidden = true;
      conjBtn.setAttribute("aria-expanded", "false");
      conjBtn.textContent = "查看变位";
      return;
    }
    const inf = conjBtn.dataset.conj;
    const conjLang = conjBtn.dataset.lang || lang;
    const conj = conjLang === "pt" ? conjugatePt(inf) : conjugateEs(inf);
    const html = conjLang === "pt" ? renderConjugationPt(conj, inf) : renderConjugationEs(conj, inf);
    slot.innerHTML = html || `<p class="hint">暂无变位表</p>`;
    slot.hidden = false;
    slot.dataset.open = inf;
    conjBtn.setAttribute("aria-expanded", "true");
    conjBtn.textContent = "收起变位";
  });

  await refresh();
  if (isCurrent()) input.focus();
}

function renderVocabPicker(lang) {
  if (lang === "pt") {
    app.innerHTML = `
      <div class="page-head"><p class="eyebrow">CELPE-BRAS · PORTUGUÊS BRASILEIRO</p><h1>葡语分级背单词</h1><p>从日常沟通到精确论证，选择目标等级，积累词汇与搭配。</p></div>
      <div class="celpe-level-grid">
        ${portugueseLevels.map((level, i) => `<a class="celpe-level-card" href="#/pt/vocab/${level.id}">
          <div class="celpe-card-top"><span class="celpe-level-number">0${i + 1}</span><span>${level.count} 词与搭配</span></div>
          <h2>${level.label}</h2><p class="celpe-level-name" lang="pt-BR">${level.name}</p>
          <p class="celpe-level-focus">${level.focus}</p>
          <div class="language-features">${level.topics.map((topic) => `<span>${topic}</span>`).join("")}</div>
          <span class="language-enter">开始学习 <span aria-hidden="true">→</span></span>
        </a>`).join("")}
      </div>
      <div class="celpe-picker-footer"><p>四级共 1,200 条词汇与搭配，由本站按能力描述编排，非官方指定词表。<a href="${celpeBrasSource}" target="_blank" rel="noopener noreferrer">查看官方等级说明 ↗</a></p><a class="btn btn-secondary" href="#/pt/vocab/basic">继续原基础词库 · 127 词</a></div>`;
    return;
  }
  app.innerHTML = `
    <div class="page-head">
      <h1>西语背单词</h1>
      <p>按 DELE 等级选择词库，点击卡片回想释义，再按掌握程度打分，系统会安排复习。</p>
    </div>
    <div class="level-grid level-grid-3">
      <button class="level-pick" data-level="B2">
        <strong>B2</strong>
        <span>独立运用核心连接词、话题词与考试表达</span>
      </button>
      <button class="level-pick" data-level="C1">
        <strong>C1</strong>
        <span>论证、语域与书面高频进阶词汇</span>
      </button>
      <button class="level-pick" data-level="C2">
        <strong>C2</strong>
        <span>典雅表达、习语与精密书面词</span>
      </button>
    </div>
  `;
  app.querySelectorAll("[data-level]").forEach((btn) => {
    btn.addEventListener("click", () => {
      location.hash = `#/es/vocab/${btn.dataset.level}`;
    });
  });
}

async function mountVocab(lang, level, isCurrent) {
  const title = lang === "pt" ? (portugueseLevels.find((item) => item.id === level)?.label || "基础") : level;
  app.innerHTML = `<p class="hint" role="status">正在加载${title}词库…</p>`;
  try {
    const data = await getVocab(lang, level);
    if (!isCurrent()) return;
    app.innerHTML = "";
    flashController = createFlashcards({
      data,
      root: app,
      onExit: () => {
        location.hash = `#/${lang}/vocab`;
      },
    });
  } catch (err) {
    if (isCurrent()) {
      app.innerHTML = `<div class="empty"><p>词库加载失败，请重试。</p><button class="btn btn-primary" id="vocab-retry">重新加载</button> <a class="btn btn-secondary" href="#/${lang}/vocab">返回词库</a></div>`;
      document.getElementById("vocab-retry").onclick = () => mountVocab(lang, level, isCurrent);
    }
  }
}

function renderDelePicker() {
  app.innerHTML = `
    <div class="page-head">
      <h1>DELE 备考</h1>
      <p>选择难度后开始例题：阅读与语法可即时核对；写作/口语提供清单式评分要点。</p>
    </div>
    <div class="level-grid">
      <button class="level-pick" data-level="B2">
        <strong>DELE B2</strong>
        <span>独立运用：阅读、语法词汇、写作与口语提示</span>
      </button>
      <button class="level-pick" data-level="C1">
        <strong>DELE C1</strong>
        <span>熟练运用：论证、语域、精确词汇与深度阅读</span>
      </button>
    </div>
  `;

  app.querySelectorAll("[data-level]").forEach((btn) => {
    btn.addEventListener("click", () => {
      location.hash = `#/es/dele/${btn.dataset.level}`;
    });
  });
}

async function mountDele(level, isCurrent) {
  app.innerHTML = `<p class="hint">正在加载 ${level} 题库…</p>`;
  try {
    const data = await getDele(level);
    if (!isCurrent()) return;
    app.innerHTML = "";
    deleController = createDeleController({
      data,
      root: app,
      onExit: () => {
        location.hash = "#/es/dele";
      },
    });
  } catch (err) {
    if (isCurrent()) app.innerHTML = `<div class="empty">加载失败，请刷新重试。</div>`;
  }
}

async function router() {
  const version = ++routeVersion;
  const isCurrent = () => version === routeVersion;
  destroyControllers();
  const route = resolveRoute(location.hash);
  if (location.hash !== `#${route.path}`) history.replaceState(null, "", `#${route.path}`);
  renderNavigation(route);
  const { lang, view, level } = route;
  if (!lang) renderHome();
  else if (view === "dict") await mountDictionary(lang, isCurrent);
  else if (view === "vocab" && level) await mountVocab(lang, level, isCurrent);
  else if (view === "vocab") renderVocabPicker(lang);
  else if (view === "dele" && level) await mountDele(level, isCurrent);
  else if (view === "dele") renderDelePicker();
}

window.addEventListener("hashchange", router);
router();
