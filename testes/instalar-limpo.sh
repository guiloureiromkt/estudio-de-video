#!/usr/bin/env bash
# Instala o plugin num usuário vazio (HOME temporário), como se fosse a máquina de quem vai usar.
# Uso: bash testes/instalar-limpo.sh                         (instala de um clone do ramo atual desta pasta)
#      bash testes/instalar-limpo.sh <dono/repo>              (instala do GitHub)
#      SEM_ACESSO=1 bash testes/instalar-limpo.sh <dono/repo> (sem chave nem login: passa se o repositório é público, falha se é privado)
#      SO_INSTALAR=1 bash testes/instalar-limpo.sh            (para depois de instalar: não prepara a pasta nem faz vídeo)
#
# Depois de instalar, prepara uma pasta de trabalho como o Passo 2 da skill manda, com o cache do npm e o
# navegador começando vazios, faz um vídeo num estilo do catálogo e um quadro de um molde clássico, e diz
# quanto tempo levou e quanto ocupou no disco. Baixa cerca de 300 MB e ocupa perto de 1 GB: rode fora de aplicativo pesado.
# Medido em 09/12/2026: 38 s para preparar a pasta, 25 s para o vídeo e o quadro; 663 MB de bibliotecas e 290 MB de navegador.
#
# Atenção: trocar o HOME não esconde a chave SSH da máquina. O ssh lê a pasta ~/.ssh do usuário
# real, não a do HOME. Por isso, na máquina de quem mantém o pacote, o modo do GitHub passa mesmo
# sem login. Para testar o acesso de verdade, use SEM_ACESSO=1, que bloqueia a chave e o agente SSH.
set -uo pipefail
cd "$(dirname "$0")/.."
CASA=$(mktemp -d)
if [ -n "${1:-}" ]; then FONTE=$1; else
  # Sem endereço, instala de um clone do ramo atual: só entra o que está no git, como chegaria do GitHub.
  # O que ainda não tem commit fica de fora (a pasta desta máquina tem node_modules e vídeos que não vão no pacote).
  FONTE="$CASA/fonte"
  git clone -q --branch "$(git branch --show-current)" "$PWD" "$FONTE" || { echo "FALHOU: não clonou o ramo atual"; exit 1; }
  [ -n "$(git status --porcelain)" ] && echo "aviso: há mudanças sem commit; o teste instala o último commit do ramo $(git branch --show-current)"
fi
mkdir -p "$CASA/.claude"
if [ "${SEM_ACESSO:-}" = 1 ]; then
  export GIT_TERMINAL_PROMPT=0 SSH_AUTH_SOCK=
  export GIT_SSH_COMMAND="ssh -F /dev/null -o IdentityAgent=none -o IdentitiesOnly=yes -o IdentityFile=/dev/null -o UserKnownHostsFile=/dev/null -o StrictHostKeyChecking=no -o BatchMode=yes"
fi
# sem login do Claude no HOME vazio: o comando de plugin não precisa de conta para instalar
HOME="$CASA" claude plugin marketplace add "$FONTE" 2>&1 | tail -2
HOME="$CASA" claude plugin install video@estudio-de-video 2>&1 | tail -2
RAIZ=$(find "$CASA/.claude/plugins" -path '*/skills/estilos/SKILL.md' 2>/dev/null | head -1)
if [ -z "$RAIZ" ]; then echo "FALHOU: o plugin não apareceu em $CASA/.claude/plugins"; exit 1; fi
RAIZ=$(dirname "$(dirname "$(dirname "$RAIZ")")")
for f in skills/estilos/SKILL.md skills/editar-video/SKILL.md skills/extrair-gravacao/SKILL.md estudio/src/tema.ts docs/galeria.md docs/galeria/SplitScreen-9x16.png; do
  [ -e "$RAIZ/$f" ] || { echo "FALHOU: falta $f no plugin instalado"; exit 1; }
done
echo "instalado em $RAIZ (HOME de teste: $CASA)"
[ "${SO_INSTALAR:-}" = 1 ] && exit 0
# As pastas de teste nascem em $TMPDIR (ou /tmp). Onde o /tmp fica na memória, aponte TMPDIR para o disco antes de rodar.

# A pasta de trabalho, do zero, com os dois motores.
falhou() { echo "FALHOU: $1"; exit 1; }
TRAB=$(mktemp -d)
export HOME="$CASA" HYPERFRAMES_CACHE_DIR="$CASA/navegador"
mkdir -p "$HYPERFRAMES_CACHE_DIR" && chmod 700 "$HYPERFRAMES_CACHE_DIR"
T0=$(date +%s)
cp -r "$RAIZ/estudio" "$TRAB/estudio" || falhou "não copiou o estúdio"
[ -e "$TRAB/estudio/node_modules" ] && falhou "o plugin instalado trouxe node_modules: a instalação não é limpa"
(cd "$TRAB/estudio" && npm ci --no-audit --no-fund > "$TRAB/npm.log" 2>&1) || { tail -5 "$TRAB/npm.log"; falhou "npm ci"; }
node "$RAIZ/estudio/cenas/atualizar-pasta.mjs" "$TRAB/estudio" > "$TRAB/atualizar.log" 2>&1 || { tail -8 "$TRAB/atualizar.log"; falhou "o atualizador da pasta"; }
tail -1 "$TRAB/atualizar.log"
T1=$(date +%s)
cd "$TRAB/estudio" || falhou "a pasta de trabalho sumiu"
node cenas/montar.mjs so-letra --formato 9x16 --demo --saida out/teste > "$TRAB/montar.log" 2>&1 || { tail -5 "$TRAB/montar.log"; falhou "montar um estilo do catálogo"; }
(cd out/teste && npx hyperframes render --quality looks -w 3 -o ../so-letra-9x16.mp4 > "$TRAB/render.log" 2>&1) || { tail -8 "$TRAB/render.log"; falhou "renderizar um estilo do catálogo"; }
[ "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 out/so-letra-9x16.mp4)" = "1080,1920" ] || falhou "o vídeo do estilo não saiu em 1080 por 1920"
npx remotion still src/index.ts Explainer-9x16 out/classico.png > "$TRAB/remotion.log" 2>&1 || { tail -8 "$TRAB/remotion.log"; falhou "o quadro de um molde clássico"; }
[ -s out/classico.png ] || falhou "o quadro do molde clássico saiu vazio"
T2=$(date +%s)
MB() { du -sm "$@" 2>/dev/null | awk '{s+=$1} END {print s+0}'; }
echo "pasta de trabalho pronta em $((T1 - T0)) s; um vídeo e um quadro em mais $((T2 - T1)) s"
echo "no disco: bibliotecas $(MB "$TRAB/estudio/node_modules") MB, navegador dos estilos $(MB "$HYPERFRAMES_CACHE_DIR") MB, total $(MB "$TRAB/estudio/node_modules" "$HYPERFRAMES_CACHE_DIR") MB"
# Deu certo: as duas pastas de teste (perto de 1,5 GB) saem do disco. MANTER=1 deixa as duas para olhar.
if [ "${MANTER:-}" = 1 ]; then echo "instalação limpa: os dois motores fizeram vídeo ($TRAB)"; else cd / && rm -r -f "$CASA" "$TRAB"; echo "instalação limpa: os dois motores fizeram vídeo"; fi
