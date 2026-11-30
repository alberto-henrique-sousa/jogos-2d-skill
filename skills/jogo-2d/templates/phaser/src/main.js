// Liga Phaser, interface HTML, áudio, idioma e progresso salvo.
// Estados: "menu" (menus abertos, cena parada), "playing" e "paused".
import Phaser from "phaser";
import { initI18n, onLangChange } from "./i18n.js";
import { GameScene } from "./scenes/GameScene.js";
import { Ui } from "./ui.js";
import { audio } from "./audio.js";
import { loadSave, storeSave } from "./storage.js";
import { t } from "./i18n.js";
import { W, H } from "./rules.js";

initI18n();
if (window.self !== window.top) document.documentElement.dataset.embedded = "true";

const save = loadSave();
audio.setPrefs(save);
let state = "menu";

const scene = () => game.scene.getScene("game");

const ui = new Ui({ action });
ui.setPrefs(save);
ui.hud({ best: save.best });

function persist() {
  storeSave(save);
}

function start(progress = null) {
  state = "playing";
  ui.close();
  audio.play("start");
  audio.startMusic();
  scene().startRun(progress ?? { level: 1, score: 0, stars: 0 });
}

function pause() {
  if (state !== "playing") return;
  state = "paused";
  scene().scene.pause();
  audio.stopMusic();
  ui.message(() => t("msg.paused"));
  ui.paused();
}

function resume() {
  if (state !== "paused") return;
  state = "playing";
  ui.close();
  scene().scene.resume();
  audio.startMusic();
}

function home() {
  state = "menu";
  scene().stopRun();
  audio.stopMusic();
  ui.message(() => t("msg.ready"));
  ui.home(save.progress);
}

function action(name) {
  audio.unlock();
  switch (name) {
    case "start":
      save.progress = null;
      persist();
      return start();
    case "continue":
      return start(save.progress);
    case "instructions":
      audio.play("click");
      return ui.instructions();
    case "home":
      audio.play("click");
      return home();
    case "pause":
      return pause();
    case "resume":
      return resume();
    case "escape":
      return state === "paused" ? resume() : undefined;
    case "quit":
      scene().scene.resume();
      return home();
    case "sound":
      save.sfx = !save.sfx;
      break;
    case "music":
      save.music = !save.music;
      break;
    default:
      return;
  }
  audio.setPrefs(save);
  if (save.music && state === "playing") audio.startMusic();
  ui.setPrefs(save);
  persist();
}

// Eventos da cena: placar, fase nova (ponto de retorno) e fim de jogo.
const hooks = {
  score({ level, score }) {
    ui.hud({ level, score });
  },
  level(progress) {
    save.progress = progress;
    persist();
    ui.hud(progress);
    ui.message(() => t(progress.level === 1 ? "msg.playing" : "msg.level", { level: progress.level }));
    if (progress.level > 1) audio.play("level");
  },
  collect() {
    audio.play("collect");
  },
  over({ score }) {
    state = "menu";
    audio.play("hit");
    audio.stopMusic();
    const record = score > save.best;
    if (record) save.best = score;
    save.progress = null;
    persist();
    ui.hud({ best: save.best });
    ui.message(() => t("msg.over"));
    ui.over(score, record);
  },
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#14122b",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
  // Áudio próprio via Web Audio (src/audio.js); o motor não carrega sons.
  audio: { noAudio: true },
  // HTMLImageElement evita XHR/blob, compatível com a CSP do portal.
  loader: { imageLoadType: "HTMLImageElement" },
  input: { activePointers: 2 },
  scene: [new GameScene(hooks)],
  callbacks: {
    postBoot() {
      document.querySelector("#loading")?.remove();
      home();
    },
  },
});

// Teclado global: P/Esc pausam; qualquer tecla destrava o áudio.
window.addEventListener("keydown", (e) => {
  audio.unlock();
  if (state === "playing" && (e.key === "p" || e.key === "P" || e.key === "Escape")) pause();
});
// Perder o foco ou esconder a aba pausa a partida.
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => document.hidden && pause());

// Troca de idioma: refaz menus, HUD, rodapé e textos do canvas sem reiniciar.
onLangChange(() => {
  ui.setPrefs(save);
  ui.redraw();
  scene()?.relabel?.();
});

const resize = new ResizeObserver(() => game.scale.refresh());
resize.observe(document.querySelector("#game"));
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    resize.disconnect();
    game.destroy(true);
  });

// Somente no desenvolvimento: acesso para testes automatizados.
if (import.meta.env.DEV) window.__game = game;
