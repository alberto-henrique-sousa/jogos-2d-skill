# jogos-2d-skill

Skill do [Claude Code](https://claude.com/claude-code) que automatiza o ciclo completo de um
minijogo 2D do **Jogos da Quinta Série** (https://jogosdaquintaserie.com.br):

1. cria (ou atualiza) o jogo na `jogos-da-quinta-serie-collection`, a partir de um template
   Phaser 3.90 + Vite 8.4 já compatível com o contrato da coleção e a CSP do portal;
2. testa: sintaxe, regras, idiomas PT | EN | ES, contrato da entrega, build servido com a
   CSP real no Chrome (desktop e toque) e revisão das capturas;
3. abre a PR na collection e **pede a sua aprovação**;
4. mescla, importa no portal `jogos-da-quinta-serie`, grava as traduções do card, remove
   bundles órfãos, acrescenta o teste do jogo, atualiza o README, testa com o Nginx real e
   abre/mescla a PR do portal;
5. faz o deploy no Lightsail e confere o jogo em produção.

## Requisitos

- Windows com PowerShell, Git, Node.js 22.12+ (testado com Node 24), Google Chrome,
  Docker Desktop rodando e GitHub CLI (`gh auth login` feito).
- Os dois repositórios clonados lado a lado (a skill os encontra subindo a partir da pasta
  atual), ou as variáveis `JOGOS_COLLECTION` e `JOGOS_PORTAL` com os caminhos.
- Para o deploy: a chave SSH e o servidor configurados em `scripts/deploy-lightsail.ps1` do portal.

## Instalação

**Opção A — plugin (recomendado para receber atualizações pelo Claude Code):**

```text
/plugin marketplace add alberto-henrique-sousa/jogos-2d-skill
/plugin install jogos-2d@jogos-2d-skill
```

A skill aparece como `/jogos-2d:jogo-2d`.

**Opção B — skill pessoal, a partir de um clone:**

```powershell
git clone https://github.com/alberto-henrique-sousa/jogos-2d-skill.git
cd jogos-2d-skill
.\install.ps1            # junção em ~/.claude/skills/jogo-2d (git pull atualiza)
.\install.ps1 -Copy      # ou uma cópia
.\install.ps1 -Uninstall
```

Se o PowerShell bloquear o script (`UnauthorizedAccess`), rode
`powershell -ExecutionPolicy Bypass -File .\install.ps1` (vale só para esse comando).

A skill aparece como `/jogo-2d`. Use só uma das opções para não ter a skill duplicada.
Abra uma nova sessão do Claude Code depois de instalar.

### Plugin ou clone: diferenças

| | Plugin (opção A) | Clone + `install.ps1` (opção B) |
| --- | --- | --- |
| Comando | `/jogos-2d:jogo-2d` | `/jogo-2d` |
| Origem | cópia baixada do GitHub pelo Claude Code | junção para a pasta do clone |
| Atualizar | `/plugin` → atualizar (puxa do GitHub) | `git pull`; edições locais valem na próxima sessão, sem commit |
| Desativar | pelo menu `/plugin`, sem desinstalar | `.\install.ps1 -Uninstall` |
| Remover | `/plugin uninstall jogos-2d@jogos-2d-skill` | `.\install.ps1 -Uninstall` (o clone não é apagado) |
| Depende do clone | não | sim: apagar ou mover a pasta quebra a skill |
| Indicado para | quem só usa a skill (outra máquina, equipe) | quem mantém e edita a skill |

Nos exemplos abaixo, quem instalou como plugin troca `/jogo-2d` por `/jogos-2d:jogo-2d`.

## Uso

Abra o Claude Code na pasta que contém os dois repositórios (ou em qualquer um deles) e:

```text
/jogo-2d novo Pescaria: jogo casual de pescar peixes com vara, arrastando para lançar a linha
/jogo-2d atualizar boxe-amador: adicionar modo dois jogadores no mesmo teclado
/jogo-2d publicar helicoptero-de-resgate
/jogo-2d novo Corrida no Corredor --auto
```

- **novo**: briefing → scaffold → jogo → testes → PR → aprovação → portal → produção.
- **atualizar**: igual, partindo do jogo existente e subindo a versão.
- **publicar**: só importa no portal, testa, abre a PR e faz o deploy (jogo já aprovado na collection).
- **--auto**: autoriza mesclar as PRs e publicar sem a pergunta de aprovação. Sem ele, a skill
  para depois da PR da collection, mostra testes e capturas e pergunta se pode publicar.

Também é acionada por pedidos em linguagem natural, como "crie um jogo novo de pescaria para
o portal" ou "publique a nova versão do Boxe Amador".

## Exemplo:

/jogo-2d novo
Nome: Pescaria do Tio
Gênero: casual
Ideia: o jogador lança a linha de um barquinho e pesca peixes de tamanhos diferentes;
peixe grande puxa mais e exige segurar o botão no ritmo certo.
Objetivo: bater a meta de peso de cada lago antes do tempo acabar; 8 lagos.
Controles: mouse/toque arrastando para mirar e soltando para lançar; Espaço no teclado.
Dificuldade: fácil, normal e difícil.
Artes: usar as imagens em C:\Users\alber\Desktop\pescaria (barco, peixes, cenário).
Inspiração: mecânica de jogos clássicos de pescaria, mas com arte e nomes próprios.
Tom: o tio faz piadas ruins de pescador nos balões; pode ter palavrão leve, com opção de desligar.

## Scripts (usáveis sem a skill)

Em `skills/jogo-2d/scripts/`, Node puro, sem dependências:

| Script | Função |
| --- | --- |
| `ambiente.mjs` | encontra os repositórios, confere ferramentas, branches e lista jogos/catálogo |
| `novo-jogo.mjs --slug --title --genre [--description]` | cria `jogos/<slug>/` a partir do template |
| `validar-entrega.mjs <slug> [--ready]` | contrato do importador, capa 640×400, CSP, idiomas, arquivos versionados |
| `portal-traducoes.mjs --missing` / `--slug --file` | lista/grava traduções en/es do card |
| `portal-orfaos.mjs --slug [--apply]` | arquivos do portal que não existem mais na entrega |
| `verificar-producao.mjs --slug` | catálogo, `sourceDigest`, capa, página, recursos, player e CSP em produção |

## Estrutura

```text
.claude-plugin/            manifesto do plugin e do marketplace
install.ps1                instalação como skill pessoal
skills/jogo-2d/
  SKILL.md                 roteiro das fases (o que o Claude segue)
  references/              contrato do jogo e publicação no portal
  scripts/                 utilitários acima
  templates/phaser/        jogo base: menus, pausa, idiomas, progresso, áudio, capa, testes
```
