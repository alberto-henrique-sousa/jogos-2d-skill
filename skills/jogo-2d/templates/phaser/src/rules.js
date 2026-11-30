// Regras e números do jogo, sem Phaser: testáveis em Node (tests/rules.test.mjs).

/** Tamanho lógico do campo; o Phaser escala para caber no palco. */
export const W = 960;
export const H = 540;

export const PLAYER = { radius: 18, speed: 340 };
export const STARS_PER_LEVEL = 10;

/** Fase a partir do total de estrelas pegas (começa em 1). */
export const levelFor = (stars) => 1 + Math.floor(stars / STARS_PER_LEVEL);

/** Pontos de uma estrela: valem mais nas fases altas. */
export const starPoints = (level) => 10 * level;

/** Perigos simultâneos e velocidade crescem com a fase. */
export function hazardConfig(level) {
  return {
    count: Math.min(2 + level, 12),
    speed: Math.min(120 + level * 25, 420),
  };
}

export const hit = (a, b, ra, rb) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < (ra + rb) ** 2;
