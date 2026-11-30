import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// Phaser 3.90 testa blend modes e carrega três texturas via data: por padrão.
// A CSP do portal aceita apenas imagens locais. Extraímos os mesmos PNGs,
// preservando os pixels e o comportamento do motor, sem editar node_modules.
export function phaserLocalTextures() {
  const source = readFileSync(
    new URL("../node_modules/phaser/dist/phaser.esm.js", import.meta.url),
    "utf8",
  );
  const constant = (name) => {
    const match = source.match(new RegExp(`var ${name} = '([^']+)';`));
    if (!match)
      throw new Error(`Phaser incompatível: constante ${name} não encontrada.`);
    return match[1];
  };
  const prefix = constant("pngPrefix");
  const head = constant("pngHead");
  const end = constant("pngEnd");
  const replacements = [];

  for (const name of ["default", "missing", "white"]) {
    const match = source.match(
      new RegExp(
        `this\\.${name}Image = GetValue\\(config, 'images\\.${name}', ((?:pngPrefix \\+ )?'([^']+)')\\);`,
      ),
    );
    if (!match)
      throw new Error(`Phaser incompatível: textura ${name} não encontrada.`);
    replacements.push({
      name,
      expression: match[1],
      data: name === "white" ? match[2] : prefix + match[2],
    });
  }

  for (const name of ["magenta", "yellow"]) {
    const match = source.match(
      new RegExp(`${name}\\.src = (pngHead \\+ '([^']+)' \\+ pngEnd);`),
    );
    if (!match)
      throw new Error(`Phaser incompatível: teste ${name} não encontrado.`);
    replacements.push({
      name,
      expression: match[1],
      data: head + match[2] + end,
    });
  }

  const assets = new URL("../public/assets/phaser/", import.meta.url);
  mkdirSync(assets, { recursive: true });
  for (const { name, data } of replacements) {
    writeFileSync(
      new URL(`${name}.png`, assets),
      Buffer.from(data.split(",")[1], "base64"),
    );
  }

  return {
    name: "phaser-local-textures",
    enforce: "pre",
    transform(code, id) {
      if (!/[/\\]phaser[/\\]dist[/\\]phaser(?:\.esm)?\.js(?:\?|$)/.test(id))
        return;
      for (const { name, expression } of replacements) {
        if (!code.includes(expression))
          throw new Error(`Phaser incompatível: expressão ${name} alterada.`);
        code = code.replace(expression, `'./assets/phaser/${name}.png'`);
      }
      return { code, map: null };
    },
  };
}
