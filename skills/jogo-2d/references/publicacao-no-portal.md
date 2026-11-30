# Publicação no portal

Resumo do README do portal (`jogos-da-quinta-serie`) e do que foi feito nas importações
anteriores (seções "Importação de …" do README). O README do portal é a fonte da verdade.

## Pré-condições do importador

`scripts/import-games.mjs` exige a collection na `main`, sem alterações locais. Ele:

- valida todos os `game.json` (`ready` com id, título, descrição, versão, imageAlt, gênero,
  engine, README/CHANGELOG/CREDITS, `cover.webp`, `web/index.html`, sem links nem arquivos
  ocultos/privados em `web/`);
- copia `web/` para `public/jogos/<slug>/` e a capa para `public/assets/jogos/<slug>.webp`;
- atualiza `public/games.js` pela URL, preservando `addedAt`; muda `updatedAt` só quando a
  entrega (hash `sourceDigest`), o texto ou o gênero mudam;
- **zera `translations`** para jogos novos e quando título, descrição ou imageAlt mudam;
- **não apaga** arquivos antigos nem jogos removidos/renomeados.

O importador processa todos os jogos `ready`; jogos sem mudança ficam com o mesmo
`sourceDigest` e `updatedAt`. Confira no `git diff` que só o jogo esperado mudou.

## Traduções do card

Depois de importar, `node <base>/scripts/portal-traducoes.mjs --missing` lista os jogos sem
en/es completos. Escreva um JSON por jogo e grave:

```json
{
  "en": { "title": "…", "description": "…", "imageAlt": "…" },
  "es": { "title": "…", "description": "…", "imageAlt": "…" }
}
```

Título do card: os jogos mais recentes (Boxe Amador, Helicóptero de Resgate) mantêm o
título em **português** também em `en` e `es`, como o próprio jogo; os três primeiros
traduziram ("Hit the Glass"). Siga o padrão recente, salvo pedido do usuário.
Descrições curtas (≤160), mesmo tom do original; o `imageAlt` traduzido pode terminar com
o título em português. Se o jogo era "Inspirado no clássico X:", mantenha a menção.

## Renomear um jogo (slug novo)

Exceção trabalhosa (ver "Boxe Amador 1.0.1" no README do portal): a entrega e a capa antigas
precisam ser removidas à mão, o registro antigo do catálogo fundido ao novo preservando
`addedAt` e traduções, e o jogo deve migrar o progresso da chave antiga do `localStorage`.
O contador de acessos é por URL e recomeça. Peça confirmação ao usuário antes.

## Gênero novo

Exige rótulo em `genres` de `public/games.js`, traduções em `public/i18n.js`, botão em
`public/index.html` e a validação do importador. Faça em PR separada, com aprovação.

## Teste do jogo no portal (`tests/catalog.test.mjs`)

Para jogo novo, acrescente um teste no padrão dos existentes, adaptando os passos até a
partida começar:

```js
test('<Título> aparece em <Gênero> e roda dentro do portal', async () => {
  for (const viewport of [{width:1440,height:960},{width:390,height:844}]) {
    const page = await browser.newPage(viewport.width < 500 ? {viewport, hasTouch:true, isMobile:true} : {viewport});
    await mockTagManager(page);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if(msg.type() === 'error') errors.push(msg.text()); });
    page.on('response', response => { if(response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    await page.goto(baseURL);
    await page.locator('[data-genre=<genero>]').click();
    await page.getByRole('link', {name:'Jogar <Título>',exact:true}).click();
    const frame = page.frameLocator('iframe');
    await frame.locator('[data-action=start]').click();
    // passos extras do jogo, se houver
    await page.waitForTimeout(1500);
    assert.equal(await frame.locator('#menu').isHidden(), true);
    assert.equal(await frame.locator('html').getAttribute('data-embedded'), 'true');
    await frame.locator('#pause').click();
    assert.match(await frame.locator('#menu-title').innerText(), /pausad/i);
    await frame.locator('[data-action=resume]').click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({path:`tmp/previews/<slug>-${viewport.width}.png`});
    assert.deepEqual(errors, []);
    await page.close();
  }
});
```

Testes que contam jogos por gênero ou supõem qual é o mais recente podem precisar de ajuste
(já aconteceu com Ataque no Espaço e Boxe Amador). Ajuste a suposição, não remova a cobertura.

## README do portal

1. Atualize a frase "O catálogo inclui …" com o jogo e a versão.
2. Acrescente ao fim uma seção no padrão das anteriores:

```markdown
### Importação de AAAA-MM-DD — <Título> <versão>

<Título> <versão> importado da main limpa da collection, commit
`<sha completo>` (PR #<n>): <o que é / o que mudou, em uma ou duas frases>. <Card,
capa e entrega novos | o que mudou no catálogo>. Traduções do card em inglês e espanhol
<adicionadas | restauradas> em `public/games.js` (o importador as esvazia). <Arquivos
órfãos removidos, se houver.> Os demais jogos e a CSP global não mudaram.

Verificado com o Nginx real (`docker compose up --build -d`): `npm test` com
`PORTAL_TEST_URL` (<N> testes) e o jogo aberto no player em desktop e celular, sem erros
de JavaScript. Safari, Firefox e celulares físicos não foram testados.
```

## Modelos de PR

Collection (jogo novo):

```markdown
## Resumo
- Cria <Título> <versão> (`jogos/<slug>/`): <descrição curta>.
- <Principais mecânicas, fases, controles>.
- Idiomas PT | EN | ES, progresso salvo, áudio sintetizado, capa 640×400.

## Testes
- `npm run check`, `npm test` (<N> testes + contrato) e `npm run test:build` (CSP real, desktop e toque)
- `validar-entrega.mjs <slug> --ready`
- Capturas revisadas: menu, partida, idiomas, celular deitado e em pé.
- Não testado: Safari, Firefox, celulares físicos.
```

Portal:

```markdown
## Resumo
- Importa <Título> <versão> da collection (commit <sha curto>, PR #<n>): <o que é/mudou>.
- Traduções en/es do card; <órfãos removidos>; teste do jogo no catálogo; README.

## Testes
- `npm run check` e `npm test`
- Nginx real (`docker compose up --build -d`) com `PORTAL_TEST_URL`: <N>/<N>
- <Título> jogado em `/jogar/?jogo=%2Fjogos%2F<slug>%2F` (1440×900 e 844×390 toque), sem erros de JS/CSP.
```

Termine os corpos das PRs com a linha de atribuição do Claude Code usada no repositório.

## Deploy

`.\scripts\deploy-lightsail.ps1` (parâmetros padrão do próprio script: servidor, usuário,
chave SSH e pasta remota). Ele:

1. confere Caddy e rede no servidor (SSH);
2. roda `node --check` nos JS de `public/`, valida o compose, constrói as imagens
   `jogos-da-quinta-serie` e `jogos-da-quinta-serie-accesses` localmente (linux/amd64);
3. envia por SCP, troca a versão com backup em `.backups/`, espera healthcheck e confere
   HTTPS em `/health`, `/`, `/jogos/` e `/api/accesses`.

`-PrepareOnly` só valida e constrói, sem SSH. Não há rollback automático; o procedimento
manual está em `docs/HOSTING.md`. Nunca rode `docker compose down -v` (apaga o contador).
Depois do deploy, rode `verificar-producao.mjs --slug <slug>`. O usuário pode conferir o
GA4 em Tempo real; os testes locais não enviam eventos.
