# Instala a skill jogo-2d como skill pessoal do Claude Code (~/.claude/skills/jogo-2d).
# Por padrão cria uma junção para esta pasta: um `git pull` aqui atualiza a skill.
# Use -Copy para copiar os arquivos em vez de criar a junção, e -Uninstall para remover.
param(
  [switch]$Copy,
  [switch]$Uninstall
)
$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'skills\jogo-2d'
$skills = Join-Path $HOME '.claude\skills'
$target = Join-Path $skills 'jogo-2d'

if (Test-Path -LiteralPath $target) {
  $item = Get-Item -LiteralPath $target -Force
  if ($item.LinkType) {
    # Junção/link: remove só o link, nunca o conteúdo deste repositório.
    $item.Delete()
  } elseif ($Uninstall -or $Copy) {
    Remove-Item -LiteralPath $target -Recurse -Force -Confirm:$false
  } else {
    throw "Já existe uma pasta $target (não é link). Rode com -Copy para substituí-la por uma cópia, ou remova-a."
  }
}
if ($Uninstall) {
  Write-Host "Skill jogo-2d removida de $target."
  return
}
New-Item -ItemType Directory -Force $skills | Out-Null
if ($Copy) {
  Copy-Item -LiteralPath $source -Destination $target -Recurse
  Write-Host "Skill copiada para $target."
} else {
  New-Item -ItemType Junction -Path $target -Target $source | Out-Null
  Write-Host "Skill ligada em $target -> $source (git pull atualiza)."
}
Write-Host 'Abra uma nova sessão do Claude Code e use: /jogo-2d novo <ideia do jogo>'
