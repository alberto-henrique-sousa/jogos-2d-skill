---
name: jogo-2d
description: Cria ou atualiza um minijogo 2D do Jogos da Quinta Série de ponta a ponta — jogo na collection (jogos-da-quinta-serie-collection), testes com a CSP do portal, PR, importação no portal (jogos-da-quinta-serie) com traduções do card, testes com Nginx, PR e deploy em produção no Lightsail com verificação. Use quando o usuário pedir um jogo novo, uma nova versão ou correção de um jogo, ou para publicar/importar jogos no portal jogosdaquintaserie.com.br.
argument-hint: "[novo|atualizar|publicar] <slug ou ideia do jogo> [--auto]"
---

# Jogo 2D — da ideia à produção

Esta skill automatiza o processo dos dois repositórios:

- **Collection** (`jogos-da-quinta-serie-collection`): fontes e entregas `web/` de cada jogo em `jogos/<slug>/`.
- **Portal** (`jogos-da-quinta-serie`): catálogo estático + Nginx + contador, publicado em
  https://jogosdaquintaserie.com.br por `scripts/deploy-lightsail.ps1`.

Os scripts citados ficam na pasta `scripts/` ao lado deste SKILL.md (o diretório base da
skill aparece quando ela é carregada). Rode-os com `node "<base>/scripts/<script>.mjs"`.
Os detalhes ficam em `references/` — leia quando chegar na fase correspondente:

- [references/contrato-do-jogo.md](references/contrato-do-jogo.md): regras do jogo (contrato, idiomas, CSP, docs, testes).
- [references/publicacao-no-portal.md](references/publicacao-no-portal.md): importação, testes do portal, PRs e deploy.

Sempre leia também os READMEs dos dois repositórios: eles são a fonte da verdade e
podem ter mudado depois desta skill. Em conflito, o README do repositório vence.

## Modos

Interprete `$ARGUMENTS` e o pedido do usuário:

| Modo | Quando | Fases |
| --- | --- | --- |
| `novo` | jogo que ainda não existe | 0 → 9 |
| `atualizar` | nova versão, correção ou ajuste de um jogo existente | 0, 1, 3 → 9 (sem scaffold) |
| `publicar` | jogos já aprovados na main da collection, só importar e subir | 0, 6 → 9 |

`--auto` (ou o usuário dizer explicitamente "pode mesclar e publicar sem me perguntar")
autoriza mesclar as PRs e fazer o deploy sem a confirmação da fase 5. Sem isso, **pare na
fase 5 e peça aprovação**. Nunca trate "crie o jogo" como autorização para produção.

Mantenha uma lista de tarefas (fases abaixo) e informe o usuário em uma linha ao entrar em
cada fase. Commits e PRs em português, no estilo dos repositórios (`feat: …`, `fix: …`).

## Fase 0 — Ambiente

```powershell
node "<base>/scripts/ambiente.mjs"
```

Mostra onde estão collection e portal, ferramentas (node, npm, gh, docker, chrome),
branch/alterações de cada repositório, jogos com versão/status/portas e o catálogo.
Se algo não for encontrado, peça a pasta ou use `--collection`/`--portal`.

- Os dois repositórios precisam estar na `main`, limpos e atualizados (`git pull --ff-only`).
  Se houver alterações locais, **não descarte**: pergunte ao usuário.
- O `gh` pode não estar no PATH: use o caminho que o script mostrar
  (ex.: `& "C:\Program Files\GitHub CLI\gh.exe"` no PowerShell).
- Docker precisa estar rodando para as fases 7 e 9.

## Fase 1 — Briefing

Reúna o que faltar no pedido (use AskUserQuestion só para o que não dá para decidir sozinho):

- Nome (título em português) e slug kebab-case sem acentos. O slug é permanente.
- Ideia, objetivo, controles (teclado, mouse e toque), progressão/fases, dificuldade.
- Gênero: `arcade`, `acao`, `puzzle` ou `casual`.
- Artes: pasta com imagens fornecidas pelo autor, ou tudo desenhado por código.
- Inspiração: mecânicas e gênero de um clássico podem inspirar ("Inspirado no clássico X"),
  mas **não** copie nome, personagens, artes, sons, músicas, fases ou visual do original.
- Tom: humor de quinta série é a proposta da coleção; pergunte se pode ter palavrões
  cômicos e ofereça uma opção para desligar/censurar (como a "Zoeira" do Boxe Amador).

No modo `atualizar`, leia README, CHANGELOG, game.json e o código do jogo antes; defina o
que muda e o tipo de versão (patch para correção, minor para novidade, major para mudança grande).

## Fase 2 — Scaffold (só no modo `novo`)

```powershell
cd <collection>; git switch main; git pull --ff-only; git switch -c feat/<slug>
node "<base>/scripts/novo-jogo.mjs" --slug <slug> --title "<Título>" --genre <genero> --description "<até 160 caracteres>"
cd jogos/<slug>; npm.cmd install
```

O template (Phaser 3.90 + Vite 8.4, mesmas versões dos jogos atuais) já traz: menus,
pausa automática ao perder o foco, progresso salvo, recorde, idiomas PT | EN | ES com troca
imediata, Som/Música, áudio Web Audio, capa 640×400 e favicon gerados, build em `web/`,
`verify.mjs` (contrato) e `browser-build.cjs` (build servido em `/jogos/<slug>/` com a CSP
real, desktop e toque). A cena de exemplo (pegar estrelas) deve ser **substituída** pelo jogo.
Para atualizar, crie a branch `feat/<slug>-<novidade>` ou `fix/<slug>-<problema>`.

## Fase 3 — Implementar

Siga [references/contrato-do-jogo.md](references/contrato-do-jogo.md). Pontos que mais falham:

- Todo texto visível em `src/locales.js` nos três idiomas (inclusive textos do canvas, que
  precisam ser refeitos em `relabel()` na troca de idioma).
- Nada inline no HTML, nada de `data:`/`blob:` para imagens, nada externo (CDN, fontes, fetch).
- Mantenha os ganchos dos testes: `[data-action=start]`, `#pause`, `[data-action=resume]`,
  `[data-action=quit]`, `[data-action=continue]`, `#menu`, `#menu-title`, `[data-lang]`.
- Regras e números em `src/rules.js` (sem Phaser) com testes em `tests/rules.test.mjs`.
- Use `npm.cmd run dev` e um teste de navegador (Playwright com `window.__game` no modo dev)
  para jogar de verdade as situações principais: início, vitória/avanço, derrota, pausa.

## Fase 4 — Testar, documentar e versionar

Dentro de `jogos/<slug>/`, até tudo passar:

```powershell
npm.cmd run check
npm.cmd run build
npm.cmd test
npm.cmd run test:build
node "<base>/scripts/validar-entrega.mjs" <slug> --ready
```

- **Olhe as capturas** em `.cache/` (Read nas PNGs): menu, partida, idiomas, celular em pé
  e deitado. Texto cortado, HUD sobreposto ou tela vazia são bugs mesmo com teste verde.
- Confira `cover.webp` (640×400, elementos importantes no centro) e o favicon.
- Atualize a versão em `game.json` **e** `package.json`, `status: "ready"`,
  `CHANGELOG.md` (data de hoje), `README.md` (versão, controles, regras, comandos,
  validação e limitações honestas) e `CREDITS.md` (origem e licença de cada arte).
- Rode a validação de novo depois do build final: `web/` precisa estar no mesmo commit.

Commit e PR na collection:

```powershell
git add -A; git status   # confira: nada de node_modules/, .cache/, .env, chaves
git commit -m "feat: cria <Título> <versão>"   # com a linha Co-Authored-By de praxe
git push -u origin <branch>
gh pr create --base main --title "feat: cria <Título> <versão>" --body-file <arquivo>
```

Corpo da PR: `## Resumo` (o que o jogo é/o que mudou) e `## Testes` (comandos e
resultados, tamanhos de tela, idiomas, limitações). Modelo em publicacao-no-portal.md.

## Fase 5 — Aprovação (portão)

Sem `--auto`, pare e mostre ao usuário: link da PR, resumo, resultados dos testes, 2–3
capturas principais e limitações. Pergunte (AskUserQuestion) se aprova **mesclar e
publicar em produção**, só mesclar, ou ajustar algo. Ajustes voltam à fase 3/4 na mesma
branch. Só siga para a fase 6 com aprovação explícita (ou `--auto`).

## Fase 6 — Mesclar na collection

```powershell
gh pr merge <número> --merge --repo <dono>/jogos-da-quinta-serie-collection
cd <collection>; git switch main; git pull --ff-only; git status   # limpa
```

Não apague as branches (o histórico do repositório as mantém). Anote o commit da main
(`git rev-parse HEAD`) para o README do portal.

## Fase 7 — Importar no portal

Siga [references/publicacao-no-portal.md](references/publicacao-no-portal.md). Resumo:

```powershell
cd <portal>; git switch main; git pull --ff-only
git switch -c feat/publicar-<slug>          # ou feat/atualiza-<slug>-<versão>
node scripts/import-games.mjs <collection>
node "<base>/scripts/portal-orfaos.mjs" --slug <slug>          # revise, depois --apply
node "<base>/scripts/portal-traducoes.mjs" --missing
node "<base>/scripts/portal-traducoes.mjs" --slug <slug> --file <traducoes.json>
```

- O importador **esvazia as traduções** do card de jogos novos e de jogos cujo título,
  descrição ou imageAlt mudaram: grave en/es com `portal-traducoes.mjs` (todas as que o
  `--missing` listar, não só a do jogo da vez).
- O importador **não apaga** arquivos antigos: remova os órfãos (bundles `index-*.js` antigos).
- Jogo novo: acrescente o teste do jogo em `tests/catalog.test.mjs` (modelo na referência) e,
  se for o primeiro de um gênero ou mudar contagens, ajuste os testes que dependem disso.
- Atualize o README do portal: a frase do catálogo com as versões e uma seção
  `### Importação de <AAAA-MM-DD> — <Título> <versão>` com o commit de origem e a PR.
- `git diff --stat` deve mostrar só o jogo, a capa, `public/games.js`, testes e README.

## Fase 8 — Testar o portal

```powershell
npm.cmd ci; npm.cmd run check; npm.cmd test
docker compose up --build -d
$env:PORTAL_TEST_URL = 'http://127.0.0.1:8083'; npm.cmd test; Remove-Item Env:PORTAL_TEST_URL
```

Depois abra com Playwright `http://127.0.0.1:8083/jogar/?jogo=%2Fjogos%2F<slug>%2F`
(1440×900 e 844×390 com toque): o jogo carrega, começa, pausa, troca de idioma pelo
`?lang=`, sem erros de JS, HTTP 4xx/5xx ou violações de CSP. Não afrouxe a CSP do
`nginx.conf`: se o jogo precisar, adapte o jogo. Olhe as capturas em `tmp/previews/`.

Commit (`feat: publica <Título> <versão>`), push, PR no portal com Resumo/Testes. Com a
aprovação da fase 5 (ou `--auto`), mescle: `gh pr merge <n> --merge`, volte à `main` e
`git pull --ff-only`. Se o usuário só aprovou mesclar, pare aqui e diga como publicar.

## Fase 9 — Deploy e verificação em produção

Somente com aprovação explícita de publicar (fase 5) ou `--auto`:

```powershell
cd <portal>   # na main atualizada, com o merge da PR
.\scripts\deploy-lightsail.ps1
node "<base>/scripts/verificar-producao.mjs" --slug <slug>
```

O deploy constrói as imagens localmente, envia por SSH (chave padrão do script), espera o
healthcheck e confere `/health`, `/`, `/jogos/` e `/api/accesses`. A verificação confere o
catálogo de produção (mesmo `sourceDigest` do portal local), a capa, a página do jogo,
cada recurso do `index.html`, o player e a CSP. Se falhar, **não** tente rollback por conta
própria: relate o erro e mostre o procedimento de restauração de `docs/HOSTING.md`.

## Relatório final

Curto e factual: versão publicada, PRs (links), commits de origem, testes executados com
resultado, verificação de produção, o que não foi testado (Safari, Firefox, celulares
físicos, áudio por ouvido humano) e próximos passos sugeridos. Se algum passo foi pulado
ou falhou, diga claramente.

## Regras gerais

- Nunca faça push direto na `main`; sempre branch + PR.
- Nunca use `--force`, `--no-verify`, `git reset --hard` ou apague arquivos do usuário
  sem perguntar. Não versione `node_modules/`, `.cache/`, `.env`, `*.pem`, `*.key`.
- Não altere a CSP global, o importador ou os scripts de deploy do portal como atalho; se
  for realmente necessário, proponha em PR separada e explique.
- Não envie dados pessoais do usuário a serviços externos.
