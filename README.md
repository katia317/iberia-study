# Iberia

西班牙语与葡萄牙语的独立学习空间：各自查词、背词与保存复习进度。

## 在线访问

在线地址：

[Iberia](https://katia317.github.io/iberia-study/)

- 西语：词典 `#/es/dict`，分级背词 `#/es/vocab`，DELE `#/es/dele`
- 葡语：合并词典 `#/pt/dict`，Celpe-Bras 分级背词 `#/pt/vocab`；原 `#/pt/dict/brasil` 链接自动转到合并词典。
- 语言入口直接进入对应词典；旧的 `#/es`、`#/pt` 地址也自动转到词典。
- 首页 `#/` 选择语言；空间内可随时切换语言。
- 旧的 `#/dict`、`#/vocab/...`、`#/dele/...` 链接自动转到西语空间。

## 本地使用

```bash
cd ~/iberia-study
python3 -m http.server 5173
```

浏览器打开：http://localhost:5173

## 功能

- **巴西口语与新词**：200 条教学词条已合并到葡汉大词典的同一个搜索入口，覆盖五大地区、日常口语、粗口和网络新词。同词头的补充义项直接附在红葡汉原释义下，保留原词典内容；新增词头也可直接检索。支持中文／葡语、无重音拼写、常见变体与地区关键词搜索。每条有简体释义、语气和地区说明、原创双语例句及可展开的参考链接，共 215 个双语例句。地区是代表性分布，不代表专属；当代词包括流行多年的词及旧词新义。数据在 `data/dictionary-pt-brasil.json`，来源登记在 `sources` 字段中，中文与教学例句为本站编写，非影视台词。两份数据并行加载，在内存中合并，不改写红葡汉原文件。
- **西语**：完整西汉 / 汉西词典、动词变位、B2 / C1 / C2 分级背词，以及 DELE B2 / C1 阅读、语法词汇、写作与口语提示。
- **葡语**：完整葡汉词典、动词变位，以及 Celpe-Bras 中级（Intermediário）、中高级（Intermediário Superior）、高级（Avançado）、超高级（Avançado Superior）四级背词。每级 300 条，共 1,200 条词汇与搭配，含简体释义、词性、主题和葡语用法。保留原有双语例句，新增词条主要提供常用搭配；翻开词卡即可查看。词表由本站参照[官方等级与能力描述](https://www.gov.br/inep/pt-br/acesso-a-informacao/perguntas-frequentes-1/certificado-de-proficiencia-em-lingua-portuguesa-para-estrangeiros-celpe-bras)编排，非官方指定词表。原有词条 ID 保持不变，复习记录继续生效；原有 127 词基础词库仍可从页面下方进入。
- **记忆反馈**：翻开答案后选择“不认识”“认识”“简单”。不认识的词当日再练，认识和简单的词按间隔复习；首次选择认识间隔 1 天，简单间隔 3 天。未到期的卡片不会提前进入复习队列。
- **词典界面**：仅使用完整词典，导入入口在页面右上角；搜索识别出的动词变位默认显示为一行，点击展开或收起完整变位表。
- **葡汉释义**：内置词库使用简体中文；按词性与编号义项分组，葡语例句和中文翻译配对展示。原始词库可能包含 OCR 错字或截断，排版不会自动改写这些释义。
- **词典导入**：在对应语言词典中导入 `{h,d}` 词条数组，或包含 `zh` 及当前语言字段（`es` / `pt`）的词条数组，仅本次页面有效。
- **本地间隔复习**：西语保存在 `iberia-srs-es-v1`，葡语保存在 `iberia-srs-pt-v1`。自动读取旧版 `iberia-srs-v1` 中的西语记录，首次评分时写入西语专用存储，旧记录保留。复习进度仅保存在当前浏览器，未接入跨设备同步。

## 验证

使用支持 ES modules 的现代 Node.js 运行路由兼容与复习记录隔离测试：

```bash
node --test tests/*.test.mjs
```

安装下述转换依赖后，可运行中文转换的测试：

```bash
.venv/bin/python -m unittest discover -s tests -p 'test_*.py'
```

## 重新导入 MDX 词典

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r scripts/requirements.txt
.venv/bin/python scripts/convert_mdx.py
```

默认读取：

- `~/Downloads/简明西汉汉西词典.mdx`
- `~/Downloads/红葡汉词典[69950](100410).mdx`

导出葡汉 MDX 时会自动通过 OpenCC 转为简体并清理多余空行。也可以直接处理已有葡汉 JSON，葡语词头、拼写及重音保持不变：

```bash
.venv/bin/python scripts/simplify_pt_dictionary.py
```

> 公开仓库会包含转换后的词典 JSON。若仅私密使用，创建仓库时请选 **Private**。
