// Interface HTML: HUD, menus (início, como jogar, pausa, fim de jogo) e rodapé.
// Os cliques em [data-action] viram chamadas a `handlers.action(nome)`.
// Cada menu guarda a função que o desenha, para ser refeito na hora quando o
// jogador troca o idioma (sem recarregar e sem perder a partida).
//
// Ganchos usados pelos testes da coleção e do portal (não renomeie):
//   [data-action=start]  [data-action=continue]  #pause  [data-action=resume]
//   [data-action=quit]   #menu  #menu-title  .developer-credit  [data-lang=pt|en|es]
import { t, fmt } from "./i18n.js";

const $ = (sel) => document.querySelector(sel);
const resolve = (v) => (typeof v === "function" ? v() : v);

export class Ui {
  constructor(handlers) {
    this.handlers = handlers;
    this.menu = $("#menu");
    this.el = {
      eyebrow: $(".eyebrow"),
      title: $("#menu-title"),
      description: $(".description"),
      help: $(".help"),
      actions: $(".actions"),
      message: $("#message"),
      pause: $("#pause"),
      level: $("#level"),
      score: $("#score"),
      best: $("#best"),
    };
    this.render = null;
    this.lastMessage = "";
    this.hudState = { level: 1, score: 0, best: 0 };
    document.addEventListener("click", (e) => {
      const button = e.target.closest?.("[data-action]");
      if (!button || button.disabled) return;
      this.handlers.action(button.dataset.action, button);
      button.blur();
    });
    this.menu.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape" || e.key === "p" || e.key === "P") this.handlers.action("escape");
    });
  }

  setPrefs(save) {
    const sound = $("[data-action=sound]");
    sound.setAttribute("aria-pressed", String(save.sfx));
    sound.textContent = t("sound", { on: save.sfx });
    const music = $("[data-action=music]");
    music.setAttribute("aria-pressed", String(save.music));
    music.textContent = t("music", { on: save.music });
  }

  hud(state) {
    Object.assign(this.hudState, state);
    this.el.level.textContent = fmt(this.hudState.level);
    this.el.score.textContent = fmt(this.hudState.score);
    this.el.best.textContent = fmt(this.hudState.best);
  }

  /** Mensagem do rodapé; aceita uma função para ser refeita em outro idioma. */
  message(text) {
    this.lastMessage = text;
    this.el.message.textContent = resolve(text);
  }

  /** Abre um menu. `draw` monta o conteúdo e é refeito na troca de idioma. */
  open(draw) {
    this.render = draw;
    this.redraw();
    this.menu.hidden = false;
    this.el.pause.hidden = true;
    this.el.actions.querySelector("button")?.focus({ preventScroll: true });
  }

  close() {
    this.render = null;
    this.menu.hidden = true;
    this.el.pause.hidden = false;
  }

  redraw() {
    if (this.render) {
      const { eyebrow = t("menu.eyebrow"), title, description = "", help = null, actions } = this.render();
      this.el.eyebrow.textContent = eyebrow;
      this.el.title.textContent = title;
      this.el.description.textContent = description;
      this.el.help.hidden = !help;
      this.el.help.replaceChildren();
      if (help) {
        const list = document.createElement("ul");
        for (const item of help) {
          const li = document.createElement("li");
          li.textContent = item;
          list.append(li);
        }
        this.el.help.append(list);
      }
      this.el.actions.replaceChildren(
        ...actions.map(([action, label, primary]) => {
          const b = document.createElement("button");
          b.dataset.action = action;
          b.textContent = label;
          if (primary) b.className = "primary";
          return b;
        }),
      );
    }
    this.message(this.lastMessage);
    this.hud({});
  }

  home(progress) {
    this.open(() => ({
      title: t("doc.title"),
      description: t("menu.description"),
      actions: [
        ...(progress ? [["continue", t("menu.continue", { level: fmt(progress.level) }), true]] : []),
        ["start", t("menu.start"), !progress],
        ["instructions", t("menu.instructions")],
      ],
    }));
  }

  instructions() {
    this.open(() => ({
      title: t("help.title"),
      help: t("help.items"),
      actions: [["home", t("menu.home"), true]],
    }));
  }

  paused() {
    this.open(() => ({
      title: t("pause.title"),
      actions: [
        ["resume", t("pause.resume"), true],
        ["quit", t("pause.quit")],
      ],
    }));
  }

  over(score, record) {
    this.open(() => ({
      title: t("over.title"),
      description: `${t("over.score", { score: fmt(score) })}${record ? ` ${t("over.record")}` : ""}`,
      actions: [
        ["start", t("over.restart"), true],
        ["home", t("menu.home")],
      ],
    }));
  }
}
