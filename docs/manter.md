# Como manter o pacote

Para quem mantém o pacote. Quem só usa pode ignorar este arquivo: para receber uma atualização, o caminho está no [ATUALIZAR.md](../ATUALIZAR.md).

## O que este pacote é

Um pacote público de três skills. A parte dos estilos tem dois motores, e os dois leem as cores de `estudio/src/tema.ts`:

- **Os estilos do catálogo** (`catalogo/estilos.json` e `estudio/cenas/`): páginas animadas que o HyperFrames transforma em vídeo. Foram escritos neste repositório. Para acrescentar um, siga o [novo-estilo.md](novo-estilo.md).
- **Os moldes clássicos** (`estudio/src/`): os dez da primeira versão, em Remotion. São uma cópia limpa de ferramentas que continuam evoluindo em outro lugar; só passa para cá o que for pedido, pelo caminho descrito abaixo.

## O que fica de fora, e por quê

- **Marca pessoal** (cores, fontes, nome, vinhetas): virou o tema neutro `estudio/src/tema.ts` e o `NOME_DA_MARCA` de `estudio/src/Vinhetas.tsx`.
- **Mídia de exemplo com gente de verdade** (rostos, vozes, capturas, legendas de fala real): a mídia de exemplo é feita por código (`estudio/demo/gerar-demos.sh`).
- **Tudo o que depende de gerador pago de imagem, vídeo ou voz.** O pacote só leva o que roda com o Claude e a máquina de quem usa.
- **Skills de outros autores** (Remotion, Lottie, roteiro curto): instaladas da fonte pelo README, não copiadas.

## Versões fixadas

- HyperFrames **0.10.17** e GSAP **3.15.0** (o motor dos estilos do catálogo). Pedem Node **22.19** ou mais novo.
- Remotion **4.0.527**, React **19.2.3**, zod **4.5.4** (os moldes clássicos). Tudo em `estudio/package.json` e `package-lock.json`.
- faster-whisper **1.2.1** com PyAV **abaixo de 19** (`skills/editar-video/pyproject.toml`): o PyAV 19 tirou um parâmetro que o faster-whisper 1.2.1 usa, e a transcrição quebra.
- Os três `npx skills add` do README foram conferidos em 27/11/2026.

## Os testes

Rodam da raiz do repositório. Os três últimos renderizam vídeo e instalam bibliotecas: rode fora de qualquer aplicativo pesado, um de cada vez. Juntos eles ocupam uns 5 GB de espaço temporário enquanto rodam (cópias da pasta de trabalho, bibliotecas e o cache de quadros do HyperFrames). Em máquina onde o `/tmp` fica na memória, aponte `TMPDIR` para uma pasta do disco antes: `export TMPDIR=~/.cache/estudio-de-video-testes && mkdir -p $TMPDIR && chmod 700 $TMPDIR`. O `chmod` importa: o HyperFrames não instala o navegador dentro de uma pasta em que outra conta do computador pode escrever.

| Comando | O que prova |
|---|---|
| `node testes/catalogo.mjs` | o catálogo está inteiro, cada estilo tem roteiro, perguntas e demonstração, e `docs/estilos.md` confere com ele |
| `bash testes/cores-fora-do-tema.sh` | nenhuma cor de marca escrita fora do `tema.ts` |
| `node testes/montador.mjs` | o montador recusa o que deve recusar (arquivo de fora, texto acima do limite) |
| `node testes/pedido.mjs` | o pedido sai letra por letra como combinado e se lê de volta igual |
| `node testes/todos-os-formatos.mjs [id ...]` | cada estilo sai nos quatro formatos, com o exemplo comum e com o texto no limite, sem nada fora do quadro |
| `node testes/pedido.mjs --render` | um pedido de verdade por roteiro vira vídeo |
| `node testes/pasta-antiga.mjs` | a pasta de quem já usava a versão 1 é atualizada com o tema intacto |
| `bash testes/instalar-limpo.sh` | o pacote instala num usuário vazio e faz um vídeo |

## Como passar um molde clássico para cá

1. Copiar só o molde que mudou para `estudio/src/<Molde>/`.
2. Ligar o molde ao tema: cores e fontes vêm de `../tema` (`MARCA`, `ESCURO`, `CLARO`, `FONT`), nunca escritas direto no molde. Mídia nova de exemplo se faz por código, em `estudio/demo/gerar-demos.sh`.
3. Provar: `cd estudio && npx tsc --noEmit`, `bash testes/cores-fora-do-tema.sh`, `bash testes/galeria.sh` (e olhar as capturas que mudaram; molde novo ganha uma ficha em `docs/galeria.md`) e `bash testes/instalar-limpo.sh`.

## Antes de cada publicação

1. O teste de limpeza de quem mantém (fora deste repositório) precisa dizer `limpo`. Ele procura marca pessoal, nome de cliente, chave e caminho de máquina nos arquivos e no histórico.
2. Todos os testes da tabela acima passam.
3. A versão sobe em `.claude-plugin/plugin.json`, e a do catálogo em `catalogo/estilos.json`, pela regra do [pedido.md](../catalogo/pedido.md): estilo novo sobe o segundo número; mudança no formato do pedido sobe o primeiro.
4. Commit e envio ao GitHub. O pacote publica antes da tela de escolha: a tela nunca mostra um estilo que o pacote público ainda não tem.

## Acesso

- O repositório é público: qualquer pessoa instala com o endereço, sem login.
- Para fechar de novo: `gh repo edit guiloureiromkt/estudio-de-video --visibility private --accept-visibility-change-consequences`.
- Se algo pessoal escapar para o repositório: fechar na hora (comando acima), limpar e recriar a partir de uma cópia limpa. O que já foi clonado não volta; por isso a limpeza vem antes de cada envio.
