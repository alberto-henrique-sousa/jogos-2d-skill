// Preferências, recorde e progresso salvos apenas no navegador (localStorage).
// Nada é enviado para servidores. Falhas (modo privado, bloqueio) são ignoradas.
// A chave é própria do jogo; o idioma usa a chave compartilhada da coleção (i18n.js).

const KEY = "__SLUG__:v1";
const MAX_LEVEL = 9999;

const int = (value, min, max) => (Number.isInteger(value) && value >= min && value <= max ? value : null);

/** Ponto de retorno: início da fase `level` com os pontos daquele momento. */
export function sanitizeProgress(data) {
  if (!data || typeof data !== "object") return null;
  const progress = {
    level: int(data.level, 1, MAX_LEVEL),
    score: int(data.score, 0, Number.MAX_SAFE_INTEGER),
    stars: int(data.stars, 0, Number.MAX_SAFE_INTEGER),
  };
  return Object.values(progress).includes(null) ? null : progress;
}

const defaults = () => ({ sfx: true, music: true, best: 0, progress: null });

export function loadSave() {
  const base = defaults();
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      sfx: typeof data.sfx === "boolean" ? data.sfx : base.sfx,
      music: typeof data.music === "boolean" ? data.music : base.music,
      best: Math.max(0, Number(data.best) || 0),
      progress: sanitizeProgress(data.progress),
    };
  } catch {
    return base;
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Armazenamento indisponível: o jogo segue sem salvar.
  }
}
