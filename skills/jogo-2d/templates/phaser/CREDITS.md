# Créditos e licenças

- **Projeto e direção:** **__DEVELOPER__** / Jogos da Quinta Série.
- **Programação, artes vetoriais, áudio sintetizado, capa e documentação:** preparados com
  assistência do Claude Code (Anthropic) em __DATE__, sob direção do autor.
- **Fontes:** pilha de sistema `Arial, Helvetica, sans-serif`; nenhum arquivo de fonte distribuído.

## Artes

<!-- Liste cada arte fornecida (arquivo, origem, licença) ou declare que tudo é desenhado por código. -->

A capa `cover.webp`, o favicon e os gráficos do jogo são desenhados por código original do
projeto (`scripts/prepare-brand.mjs` e formas do Phaser).

## Bibliotecas distribuídas em `web/`

| Biblioteca | Versão | Licença | Arquivo |
| --- | --- | --- | --- |
| Phaser | 3.90.0 | MIT | `web/licenses/phaser.txt` |
| eventemitter3 (dependência do Phaser) | — | MIT | `web/licenses/eventemitter3.txt` |

Vite, Sharp e Playwright são usados só no desenvolvimento e não entram na entrega.
