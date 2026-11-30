// Áudio sintetizado com Web Audio: sem arquivos de som, sem fetch, compatível
// com a CSP do portal. O contexto só é criado depois de um gesto do jogador.

let ctx = null;
let master = null;
let musicTimer = null;
let step = 0;
const prefs = { sfx: true, music: true };

function ensure() {
  if (ctx) return ctx.state === "suspended" ? (ctx.resume(), ctx) : ctx;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, duration, { type = "square", volume = 0.25, at = 0, slide = 0 } = {}) {
  if (!ctx) return;
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const SFX = {
  start: () => [523, 659, 784].forEach((f, i) => tone(f, 0.12, { at: i * 0.08 })),
  collect: () => tone(880, 0.1, { type: "triangle", slide: 440 }),
  level: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.12, { at: i * 0.07, type: "triangle" })),
  hit: () => tone(220, 0.45, { type: "sawtooth", slide: -160, volume: 0.3 }),
  click: () => tone(660, 0.05, { volume: 0.12 }),
};

const MELODY = [262, 330, 392, 330, 294, 349, 440, 349];

export const audio = {
  setPrefs({ sfx, music }) {
    prefs.sfx = sfx;
    prefs.music = music;
    if (!music) this.stopMusic();
  },
  /** Chame em todo gesto do jogador (clique, toque, tecla). */
  unlock() {
    ensure();
  },
  play(name) {
    if (!prefs.sfx || !ensure()) return;
    SFX[name]?.();
  },
  startMusic() {
    if (!prefs.music || musicTimer || !ensure()) return;
    musicTimer = setInterval(() => {
      const note = MELODY[step++ % MELODY.length];
      tone(note / 2, 0.22, { type: "triangle", volume: 0.12 });
    }, 260);
  },
  stopMusic() {
    clearInterval(musicTimer);
    musicTimer = null;
  },
};
