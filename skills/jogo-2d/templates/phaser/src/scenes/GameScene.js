// Partida de exemplo: o jogador pega estrelas e foge das bolas vermelhas.
// Substitua pela jogabilidade do jogo, mantendo a interface com main.js:
// startRun(progress), stopRun(), relabel() e os ganchos hooks.score/level/collect/over.
// Gráficos desenhados por código (formas do Phaser): nada de data: URLs, que a
// CSP do portal bloqueia. Imagens devem vir de public/assets/ (arquivos locais).
import Phaser from "phaser";
import { W, H, PLAYER, levelFor, starPoints, hazardConfig, hit } from "../rules.js";

const STAR_R = 14;
const HAZARD_R = 16;

export class GameScene extends Phaser.Scene {
  constructor(hooks) {
    super({ key: "game" });
    this.hooks = hooks;
    this.running = false;
  }

  create() {
    this.add.rectangle(W / 2, H / 2, W, H, 0x1d1a3f);
    for (let i = 0; i < 60; i++)
      this.add.circle(Phaser.Math.Between(0, W), Phaser.Math.Between(0, H), Phaser.Math.Between(1, 2), 0xffffff, 0.35);

    this.player = this.add.circle(W / 2, H / 2, PLAYER.radius, 0x5ee6a8).setStrokeStyle(4, 0xffffff);
    this.star = this.add.star(0, 0, 5, STAR_R * 0.5, STAR_R, 0xffd84a).setVisible(false);
    this.hazards = [];

    this.keys = this.input.keyboard.addKeys("UP,DOWN,LEFT,RIGHT,W,A,S,D");
    this.target = null;
    this.input.on("pointerdown", (p) => (this.target = { x: p.worldX, y: p.worldY }));
    this.input.on("pointermove", (p) => p.isDown && (this.target = { x: p.worldX, y: p.worldY }));
    this.input.on("pointerup", () => (this.target = null));
  }

  startRun(progress) {
    this.level = progress.level;
    this.score = progress.score;
    this.stars = progress.stars;
    this.player.setPosition(W / 2, H / 2);
    this.target = null;
    this.placeStar();
    this.spawnHazards();
    this.running = true;
    this.hooks.score({ level: this.level, score: this.score });
    this.hooks.level({ level: this.level, score: this.score, stars: this.stars });
  }

  stopRun() {
    this.running = false;
    this.star.setVisible(false);
    for (const h of this.hazards) h.destroy();
    this.hazards = [];
  }

  /** Refaz textos desenhados no canvas na troca de idioma (este exemplo não tem). */
  relabel() {}

  placeStar() {
    this.star.setPosition(Phaser.Math.Between(40, W - 40), Phaser.Math.Between(40, H - 40)).setVisible(true);
  }

  spawnHazards() {
    for (const h of this.hazards) h.destroy();
    const { count, speed } = hazardConfig(this.level);
    this.hazards = Array.from({ length: count }, () => {
      const h = this.add.circle(0, 0, HAZARD_R, 0xff5468).setStrokeStyle(3, 0x7a1022);
      // Nasce numa borda, longe do jogador.
      const side = Phaser.Math.Between(0, 3);
      h.x = side === 0 ? HAZARD_R : side === 1 ? W - HAZARD_R : Phaser.Math.Between(0, W);
      h.y = side === 2 ? HAZARD_R : side === 3 ? H - HAZARD_R : Phaser.Math.Between(0, H);
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      h.vx = Math.cos(angle) * speed;
      h.vy = Math.sin(angle) * speed;
      return h;
    });
  }

  update(_, deltaMs) {
    if (!this.running) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const k = this.keys;
    let dx = (k.RIGHT.isDown || k.D.isDown) - (k.LEFT.isDown || k.A.isDown);
    let dy = (k.DOWN.isDown || k.S.isDown) - (k.UP.isDown || k.W.isDown);
    if (this.target) {
      const tx = this.target.x - this.player.x;
      const ty = this.target.y - this.player.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 6) [dx, dy] = [tx / dist, ty / dist];
    }
    const len = Math.hypot(dx, dy) || 1;
    this.player.x = Phaser.Math.Clamp(this.player.x + (dx / len) * PLAYER.speed * dt, PLAYER.radius, W - PLAYER.radius);
    this.player.y = Phaser.Math.Clamp(this.player.y + (dy / len) * PLAYER.speed * dt, PLAYER.radius, H - PLAYER.radius);

    for (const h of this.hazards) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < HAZARD_R || h.x > W - HAZARD_R) h.vx *= -1;
      if (h.y < HAZARD_R || h.y > H - HAZARD_R) h.vy *= -1;
      if (hit(this.player, h, PLAYER.radius * 0.8, HAZARD_R)) {
        this.running = false;
        this.cameras.main.shake(250, 0.01);
        this.hooks.over({ score: this.score });
        return;
      }
    }

    if (hit(this.player, this.star, PLAYER.radius, STAR_R)) {
      this.stars += 1;
      this.score += starPoints(this.level);
      this.hooks.collect();
      const level = levelFor(this.stars);
      if (level !== this.level) {
        this.level = level;
        this.spawnHazards();
        this.hooks.level({ level, score: this.score, stars: this.stars });
      }
      this.hooks.score({ level: this.level, score: this.score });
      this.placeStar();
    }
    this.star.rotation += dt * 2;
  }
}
