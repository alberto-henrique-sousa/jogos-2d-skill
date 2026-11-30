# Contrato de um jogo da collection

Resumo das regras do README da collection e das convenções dos jogos existentes
(Acerte o Careca, Acerte o Copo, Ataque no Espaço, Boxe Amador, Helicóptero de Resgate).
O README da collection continua sendo a fonte da verdade.

## Estrutura

```text
jogos/<slug>/
  game.json            # manifesto lido pelo importador do portal
  cover.webp           # capa do card, WebP 640×400 (8:5), elementos importantes no centro
  README.md CHANGELOG.md CREDITS.md
  ART.md BALANCE.md    # opcionais, quando houver processamento de arte ou calibração
  package.json package-lock.json vite.config.js index.html .gitignore
  src/                 # fontes (Phaser + módulos sem Phaser testáveis em Node)
  public/              # arquivos copiados como estão para o build (favicon, assets/)
  scripts/             # build, marca, verificação, sintaxe, phaser-csp
  tests/               # rules.test.mjs (Node) e browser-build.cjs (Playwright)
  web/                 # ENTREGA versionada: index.html + assets, gerada por npm run build
```

`game.json`:

```json
{
  "id": "<slug>",            // igual ao nome da pasta, kebab-case, permanente
  "title": "Título em português",
  "description": "Até 160 caracteres, em português.",
  "genre": "arcade | acao | puzzle | casual",
  "engine": "js",
  "version": "1.0.0",        // igual ao package.json
  "status": "draft | ready", // só ready é importado
  "imageAlt": "Descrição da capa para leitores de tela. <Título>.",
  "developer": "asousa"
}
```

Os jogos existentes começam a descrição com "Inspirado no clássico X:" quando há
inspiração declarada. As traduções do card **não** ficam aqui: vão para o catálogo do portal.

## Pilha e versões

- Phaser 3.90.0, Vite 8.4.0, Sharp 0.35.5 (imagens), Playwright 1.65.1 (testes, canal `chrome`).
- Node >= 22.12 (máquina usa Node 24). Use `npm.cmd` no PowerShell.
- Portas do Vite únicas por jogo (dev 5173+, preview 4173+); `novo-jogo.mjs` escolhe a próxima.
- `base: "./"` e `build.outDir: "web"`; o jogo é servido em `/jogos/<slug>/`.

## CSP do portal (nginx.conf)

`default-src 'self'; script-src 'self' …google…; style-src 'self'; img-src 'self' …google…;
font-src 'self'; connect-src 'self' …google…; frame-src 'self'; frame-ancestors 'self'`

Consequências práticas:

- Nenhum `<script>` inline, `style="…"`, `onclick=`, `eval`/`new Function`.
  Estilos dinâmicos via CSSOM (`el.style.transform = …`) são permitidos.
- Imagens só de arquivos da mesma origem: **sem `data:` e `blob:`**. O Phaser carrega 5
  texturas internas por `data:`; `scripts/phaser-csp.mjs` as extrai para PNGs locais
  (já no template). Use `loader: { imageLoadType: "HTMLImageElement" }`.
- Texturas procedurais em canvas (`this.textures.createCanvas`, `Graphics.generateTexture`)
  funcionam; `canvas.toDataURL()` para carregar como imagem não.
- Sem CDN, fontes remotas, `fetch` externo, WebSocket, workers e WebAssembly
  (exigiriam mudar a CSP — não faça sem revisão do mantenedor).
- Áudio: sintetizado com Web Audio (todos os jogos atuais). Arquivos de som locais são
  possíveis, mas aumentam o peso; o contexto só inicia após um gesto do jogador.
- O jogo roda num iframe do portal (`/jogar/?jogo=…`): detecte com
  `window.self !== window.top` (`data-embedded="true"`), pause ao perder o foco (o clique em
  "Tela cheia" tira o foco do iframe) e não dependa de `top`.

## Idiomas

- Português é a base; inglês e espanhol obrigatórios. `?lang=pt|en|es` → escolha salva em
  `localStorage["jogos-da-quinta-serie:lang"]` → idioma do navegador → português.
- Seletor visível **PT | EN | ES** (botões `[data-lang]` com `aria-pressed`) ao lado de Som e
  Música, acessível no menu, na pausa e durante a partida (o rodapé fica acima dos menus).
- Troca imediata, sem recarregar nem perder a partida: menus, HUD, mensagens, textos do canvas.
- Traduza tudo: menus, HUD, instruções, mensagens, textos flutuantes, nomes de fases, itens,
  personagens, `title`, `meta description`, `aria-label`, `alt`. `<html lang>` = `pt-BR`/`en`/`es`.
  Números com `toLocaleString` do idioma (`fmt` em `i18n.js`).
- O título do jogo e "Jogos da Quinta Série" ficam em português (`doc.title` igual nos três).
- Teste automatizado de chaves, listas e variáveis (`tests/rules.test.mjs`); teste de
  navegador com `locale: 'pt-BR'`, troca de idioma e persistência após recarregar.
- Valide no desktop e no celular deitado e em pé: textos em inglês/espanhol são maiores.

## Interface e ganchos

O template define e os testes (do jogo e do portal) usam:

| Gancho | Uso |
| --- | --- |
| `[data-action=start]` | botão principal do menu inicial |
| `[data-action=continue]` | aparece quando há progresso salvo |
| `#pause` / `[data-action=resume]` / `[data-action=quit]` | pausa, continuar, sair ao menu |
| `#menu`, `#menu-title` | overlay dos menus e seu título |
| `.developer-credit` | "Desenvolvido por: <developer>" no menu |
| `[data-lang=pt|en|es]`, `[data-action=sound]`, `[data-action=music]` | rodapé |

Se o jogo tiver passos extras antes da partida (escolher nave, briefing), mantenha
`[data-action=start]` como o primeiro clique e documente os demais para o teste do portal.

Também esperados: progresso salvo por fase em `localStorage["<slug>:v1"]` com "Continuar",
recorde, pausa por P/Esc e ao perder o foco/ocultar a aba, aviso para deitar o celular em
pé, controles de toque com alvos de pelo menos 44 px, `window.__game` **só** em `import.meta.env.DEV`.

## Artes

- Artes fornecidas pelo autor: preserve os originais em `src/assets/art/` (nomes sem
  acentos/espaços), gere versões otimizadas (WebP/PNG) por script reproduzível
  (`scripts/prepare-art.mjs`, com Sharp) em `public/assets/`, documente em `ART.md` e `CREDITS.md`.
- Sem artes: desenhe por código (SVG → Sharp nos scripts, ou formas/Graphics do Phaser).
- Evite texto dentro de imagens (não traduz); na capa o título em português é aceitável.
- Capa: composição original 640×400 por `scripts/prepare-brand.mjs`, legível em card pequeno.

## Documentação

- **README.md**: versão e status, descrição, objetivo, controles (teclado, mouse, toque),
  regras e números principais, idiomas, áudio, comandos exatos (instalar, dev, build, test,
  test:build, preview), organização do código, HTTP/CSP, validação e limitações honestas.
- **CHANGELOG.md**: `## <versão> — <AAAA-MM-DD>` com o que mudou, mais recente no topo.
- **CREDITS.md**: autoria (asousa / Jogos da Quinta Série; assistência do Claude Code),
  origem e licença de cada arte, referências de jogabilidade (só como referência),
  bibliotecas distribuídas em `web/` com licença (copiadas para `web/licenses/`).
- O build copia `CREDITS.md` para `web/licenses/`.

## Testes mínimos antes de `ready`

1. `npm.cmd run check` — sintaxe de todos os fontes.
2. `npm.cmd test` — regras + idiomas + progresso + `verify.mjs` (contrato, capa, sincronia public/web, sem inline).
3. `npm.cmd run test:build` — build servido em `/jogos/<slug>/` com a CSP real do `nginx.conf`
   do portal, desktop (teclado/mouse) e celular (toque), sem erros de JS/HTTP/CSP.
   Acrescente verificações próprias do jogo (pontuar, perder vida, passar de fase).
4. `validar-entrega.mjs <slug> --ready` — checagem independente da skill.
5. Capturas revisadas visualmente.
