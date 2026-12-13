export const languages = {
  es: { name: "西班牙语", native: "Español", short: "西", dictionary: "西汉 / 汉西词典", example: "casas / habló / 虽然" },
  pt: { name: "葡萄牙语", native: "Português", short: "葡", dictionary: "葡汉词典", example: "casas / falou / 你好" },
};

// Keep existing bookmarks working. The original vocabulary and DELE are Spanish.
export function resolveRoute(hash) {
  let path = hash.replace(/^#/, "").replace(/\/+$/, "") || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  if (/^\/(dict|vocab|dele)(\/|$)/i.test(path)) path = `/es${path}`;
  const match = path.match(/^\/(es|pt)(?:\/(dict|vocab|dele))?(?:\/([a-z0-9-]+))?$/i);
  if (!match) {
    const lang = path.match(/^\/(es|pt)(\/|$)/i)?.[1].toLowerCase();
    return lang ? { lang, view: "dict", level: null, path: `/${lang}/dict` } : { lang: null, view: "home", level: null, path: "/" };
  }
  const lang = match[1].toLowerCase();
  const view = match[2]?.toLowerCase() || "dict";
  const level = match[3] ? (lang === "pt" ? match[3].toLowerCase() : match[3].toUpperCase()) : null;
  if (lang === "pt" && view === "vocab" && level === "basic") {
    return { lang, view: "vocab", level: null, path: "/pt/vocab" };
  }
  const valid = view === "dict" ? !level
    : view === "dele" ? lang === "es" && (!level || ["B2", "C1"].includes(level))
      : !level || (lang === "es" ? ["B2", "C1", "C2"].includes(level) : portugueseLevels.map((item) => item.id).includes(level));
  if (!valid) return { lang, view: "dict", level: null, path: `/${lang}/dict` };
  return { lang, view, level, path: `/${lang}/${view}${level ? `/${level}` : ""}` };
}

export function switchLanguagePath(route, lang) {
  return `/${lang}/${route.view === "vocab" ? "vocab" : "dict"}`;
}
import { portugueseLevels } from "./vocab-pt.js?v=2";

