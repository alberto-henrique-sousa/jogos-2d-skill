// Idiomas do jogo: português (padrão), inglês e espanhol.
// Ordem de escolha: ?lang= na URL, escolha salva (compartilhada entre os jogos
// da coleção), idioma do navegador e, por fim, português.
// Textos estáticos do HTML usam data-i18n="chave" e
// data-i18n-attr="atributo:chave;outro:chave".
import { LOCALES } from "./locales.js";

export const LANGS = ["pt", "en", "es"];
const KEY = "jogos-da-quinta-serie:lang";
const HTML_LANG = { pt: "pt-BR", en: "en", es: "es" };
const NUMBER_LOCALE = { pt: "pt-BR", en: "en-US", es: "es-ES" };
const listeners = new Set();

const valid = (value) => {
  const code = String(value || "").slice(0, 2).toLowerCase();
  return LANGS.includes(code) ? code : null;
};

function detect() {
  try {
    const fromUrl = valid(new URLSearchParams(location.search).get("lang"));
    if (fromUrl) return fromUrl;
  } catch {
    // URL indisponível: segue para as próximas opções.
  }
  try {
    const saved = valid(localStorage.getItem(KEY));
    if (saved) return saved;
  } catch {
    // Armazenamento bloqueado: usa o idioma do navegador.
  }
  for (const code of navigator.languages || [navigator.language]) {
    const found = valid(code);
    if (found) return found;
  }
  return "pt";
}

let lang = detect();

export const getLang = () => lang;

/** Texto traduzido; `{nome}` é trocado por vars.nome. Funções recebem vars. */
export function t(key, vars = {}) {
  const value = LOCALES[lang]?.[key] ?? LOCALES.pt[key] ?? key;
  if (typeof value === "function") return value(vars);
  if (typeof value !== "string") return value;
  return value.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? vars[name] : `{${name}}`));
}

export const fmt = (n) => Math.round(n).toLocaleString(NUMBER_LOCALE[lang]);
export const fmtDecimal = (n, digits = 1) =>
  Number(n).toLocaleString(NUMBER_LOCALE[lang], { maximumFractionDigits: digits });
export const fmtFixed = (n, digits = 1) =>
  Number(n).toLocaleString(NUMBER_LOCALE[lang], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export function applyDom(root = document) {
  document.documentElement.lang = HTML_LANG[lang];
  document.title = t("doc.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("doc.description"));
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll("[data-i18n-attr]"))
    for (const pair of el.dataset.i18nAttr.split(";")) {
      const [attr, key] = pair.split(":");
      el.setAttribute(attr.trim(), t(key.trim()));
    }
  for (const el of root.querySelectorAll("[data-lang]"))
    el.setAttribute("aria-pressed", String(el.dataset.lang === lang));
}

export function setLang(next) {
  const code = valid(next);
  if (!code || code === lang) return;
  lang = code;
  try {
    localStorage.setItem(KEY, code);
  } catch {
    // Sem armazenamento: vale só para esta visita.
  }
  applyDom();
  for (const fn of listeners) fn(code);
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Liga os botões [data-lang] (PT | EN | ES) e aplica o idioma inicial. */
export function initI18n() {
  document.addEventListener("click", (e) => {
    const button = e.target.closest?.("[data-lang]");
    if (!button) return;
    setLang(button.dataset.lang);
    button.blur();
  });
  applyDom();
}
