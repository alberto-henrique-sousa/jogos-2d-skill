# __TITLE__

Jogo 2D em JavaScript, Phaser 3.90.0 e Vite 8.4.0.
Versão 0.1.0, status `draft`.
Desenvolvido por **__DEVELOPER__**.

__DESCRIPTION__

## Objetivo

<!-- O que o jogador precisa fazer para vencer ou avançar e quando o jogo acaba. -->

## Jogar

- **Teclado:** setas ou WASD movem; P ou Esc pausam.
- **Mouse:** segure e arraste para guiar.
- **Toque (celular/tablet):** segure e arraste; pausa no canto superior direito.
- Perder o foco ou ocultar a aba pausa automaticamente. Som, Música e idioma ficam no rodapé.

## Regras

<!-- Pontuação, fases, dificuldade, vidas, progresso salvo (chave `__SLUG__:v1`). -->

## Idiomas

O jogo fala português, inglês e espanhol. Os botões **PT | EN | ES** no rodapé, ao lado de
Som e Música, trocam o idioma na hora, com o menu aberto ou no meio da partida.

- Idioma inicial: `?lang=pt|en|es` na URL; senão a escolha salva (chave
  `jogos-da-quinta-serie:lang`, compartilhada pela coleção); senão o idioma do navegador;
  por fim, português. Valores desconhecidos ou armazenamento bloqueado não geram erro.
- `<html lang>`, título, descrição e rótulos de acessibilidade acompanham o idioma.
- O nome do jogo e "Jogos da Quinta Série" ficam em português.

Textos em `src/locales.js` (português é a base). `npm.cmd test` confere se inglês e espanhol
têm as mesmas chaves, listas do mesmo tamanho e as mesmas variáveis.

## Áudio

Sem arquivos de som: efeitos e música sintetizados com Web Audio (`src/audio.js`). O áudio
só começa após um gesto do jogador.

## Instalar, desenvolver, gerar e testar

Requer Node.js >=22.12.0 e npm. Sharp 0.35.5 só no processamento de imagens; Playwright
1.65.1 só nos testes de navegador (precisa do Google Chrome instalado ou de
`GAME_TEST_CHANNEL`). Versões fixadas em `package.json` e `package-lock.json`.

Na raiz da coleção:

```powershell
cd jogos/__SLUG__
npm.cmd ci
npm.cmd run dev
```

Abra http://127.0.0.1:__DEV_PORT__/. Em Linux/macOS use `npm`. Dentro da pasta do jogo:

```powershell
npm.cmd run check        # sintaxe de todos os fontes
npm.cmd run build        # capa, favicon, bundle e licenças em web/
npm.cmd test             # regras, idiomas e progresso + contrato da entrega
npm.cmd run test:build   # build em /jogos/__SLUG__/ com a CSP real, mouse/teclado e toque
npm.cmd run preview      # prévia do build em http://127.0.0.1:__PREVIEW_PORT__/
```

`test:build` lê `../../../jogos-da-quinta-serie/nginx.conf`; em outra estrutura defina
`GAME_TEST_NGINX_CONFIG` com o caminho do `nginx.conf` do portal. Não use `file://`. O build
recria `web/` por completo; versione fontes, capa, documentação e `web/` juntos.

## Organização

- `src/scenes/GameScene.js`: partida.
- `src/rules.js`: constantes e regras sem Phaser (testáveis em Node).
- `src/ui.js`: HUD e menus HTML. `src/audio.js`: efeitos e música.
- `src/storage.js`: recorde, preferências e progresso. `src/locales.js` e `src/i18n.js`: idiomas.
- `scripts/`: marca (capa e favicon), build, verificação, sintaxe e adaptação das texturas do Phaser à CSP.
- `tests/`: regras (Node) e build com CSP (Playwright).

## HTTP, portal e CSP

Sirva `web/` em `/jogos/__SLUG__/`, com MIME correto para JS, CSS, PNG e WebP.
Sem SPA fallback, CDN, WebAssembly, workers ou backend. Nenhum script ou estilo inline,
`eval`, fonte remota ou pedido externo. Imagens só da mesma origem (sem `data:`/`blob:`),
carregadas por `HTMLImageElement`. As texturas internas do Phaser são extraídas para PNGs
locais por `scripts/phaser-csp.mjs`.

## Validação e limitações

<!-- Navegadores, tamanhos de tela e o que não foi testado (Safari, Firefox, celulares físicos). -->
