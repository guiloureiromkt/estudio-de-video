# Como acrescentar um estilo

Para quem mantém o pacote e nunca escreveu um estilo. Este arquivo dá a volta inteira: o que é um estilo, onde ele mora, a receita em oito passos e o caminho até ele aparecer para quem usa.

## Antes de começar: roteiro e pele

Um estilo do catálogo tem duas partes.

O **roteiro** é o esqueleto do vídeo: o que entra na tela, em que ordem, em que lugar e por quanto tempo. Cada roteiro é um arquivo em `estudio/cenas/roteiros/` (`fala.mjs`, `lista.mjs`, `letra.mjs` e os outros). Ele recebe os dados do vídeo (as frases, o título, a gravação) e devolve uma página animada.

A **pele** é o jeito de vestir esse esqueleto: a letra, as formas, o movimento, a disposição. A pele fica no catálogo, como um punhado de opções que o roteiro lê, sem código nenhum. "Cartões escuros" e "Borda grossa" são o mesmo roteiro (`lista`) com peles diferentes.

Um estilo novo que cabe num roteiro que já existe custa uma entrada no catálogo e, às vezes, uma opção a mais no roteiro. Um estilo que não cabe em nenhum pede um roteiro novo, que dá bem mais trabalho. Por isso, comece sempre procurando o roteiro mais perto.

## Onde cada coisa mora

| Arquivo | O que é |
|---|---|
| `catalogo/estilos.json` | a lista dos estilos: nome, descrição do cartão, roteiro, pele e as perguntas que a pessoa responde |
| `estudio/cenas/roteiros/<roteiro>.mjs` | o roteiro: a função `montar`, o exemplo comum (`demo`), o exemplo com texto no limite (`aperto`) e o `preparo` (como preencher os dados a partir do pedido) |
| `estudio/cenas/base.mjs` | o que todos os roteiros usam: a régua de cada formato, a leitura do tema, a moldura da página, a entrada da gravação |
| `estudio/cenas/montar.mjs` | monta a página de um estilo e confere se algum texto passou da borda |
| `estudio/src/tema.ts` | as cores e a fonte. É o arquivo que cada pessoa troca pela marca dela |
| `docs/demos/` | o vídeo e os três quadros de demonstração de cada estilo |

Três regras valem para todo roteiro, e os testes cobram as três:

- **Nenhuma cor se escreve num roteiro.** A função `lerTema` lê as cores de `src/tema.ts`, e o roteiro usa `tema.principal`, `tema.secundaria`, `tema.claro`, `tema.escuro` e `tema.cinza`. O motivo: quem usa o pacote troca as cores num arquivo só, e o estilo precisa sair com a marca dela. Tom de cinza pode. O teste `cores-fora-do-tema.sh` acusa o resto.
- **Toda medida sai da régua** (`r.px(n)`), para o estilo servir nos quatro formatos. Nada de pixel fixo.
- **Todo elemento com texto leva `data-conferir`.** É por ele que o montador mede se o texto coube no quadro.

## A receita, em oito passos

1. **Olhe a referência e meça.** Onde fica o texto, que tamanho tem a letra em relação ao quadro, como cada coisa entra, quanto dura. Escreva o estilo do zero: nada de texto, nome, marca ou imagem de outro vídeo entra no pacote.
2. **Escolha o roteiro.** Abra `docs/estilos.md`, ache o estilo mais parecido e veja no catálogo qual é o roteiro dele. Se nenhum serve, copie o roteiro mais perto com outro nome e mude a partir dele. O roteiro exporta `montar({ r, tema, pele, dados })`, que devolve `{ html, duracao, instantes }`, mais `demo`, `aperto` e `preparo`. Dado faltando ou acima do limite vira `throw new Error` com uma frase que a pessoa entende.
3. **Escreva a entrada no catálogo.** Copie a de um estilo do mesmo roteiro e troque `id` (minúsculas e hífen), `nome`, `serve` (a descrição do cartão, até 110 letras, dizendo o que a pessoa vê), `pele` e `demo`. As perguntas quase sempre são as mesmas do roteiro. Se o estilo pede algo que os outros não têm, isso vira uma opção com nome na pele, lida dentro do roteiro.
4. **Monte e olhe**, de dentro de `estudio/`: `node cenas/montar.mjs <id> --formato 9x16 --demo --saida out/teste`. Depois com `--aperto` no lugar de `--demo`, e nos outros três formatos. O montador sai com 3 e diz qual texto passou da borda.
5. **Rode o estilo inteiro**: `node testes/todos-os-formatos.mjs <id>`, da raiz. Ele renderiza os quatro formatos e deixa um quadro de cada em `estudio/out/conferencia/`. Olhe os quatro. Texto cortado, elemento fora do quadro ou cara de outro estilo: volte ao passo 2.
6. **Gere a demonstração**, da raiz:

   ```bash
   ffmpeg -y -i estudio/out/conferencia/<id>-9x16-demo/render.mp4 -an -vf scale=540:-2 -crf 30 -movflags +faststart docs/demos/<id>-9x16.mp4
   for f in 4x5 1x1 16x9; do ffmpeg -y -i estudio/out/conferencia/<id>-$f.png -q:v 5 docs/demos/<id>-$f.jpg; done
   ```

7. **Rode os testes rápidos e refaça a página dos estilos**: `node catalogo/gerar-galeria.mjs`, depois `node testes/catalogo.mjs`, `bash testes/cores-fora-do-tema.sh`, `node testes/montador.mjs` e `node testes/pedido.mjs`. Se o roteiro é novo, acrescente ao `testes/montador.mjs` um caso para cada coisa que ele recusa, e veja o caso falhar com a recusa desligada antes de confiar nele.
8. **Suba a versão e faça o commit.** Estilo novo sobe o segundo número de `versao` em `catalogo/estilos.json` (a regra está em `catalogo/pedido.md`) e a versão de `.claude-plugin/plugin.json`. Um commit com o código e o catálogo, outro com a demonstração.

## Duas coisas que pegam de surpresa

**O catálogo existe em dois lugares.** No pacote ele é `catalogo/estilos.json`. Na pasta de trabalho de cada pessoa existe uma cópia, `cenas/estilos.json`, feita pelo `atualizar-pasta.mjs`. Um estilo novo só chega na máquina de alguém depois que a pessoa atualiza o pacote e a pasta dela (os dois passos do `ATUALIZAR.md`). Por isso o pedido carrega a versão do catálogo, e o `ler-pedido.mjs` recusa, com a frase de atualizar, um estilo que a pasta ainda não tem.

**Mexer em `base.mjs` muda todos os estilos de uma vez.** Uma mudança na moldura, na régua ou na entrada da gravação vale para o catálogo inteiro. Depois de tocar nesse arquivo, rode `node testes/todos-os-formatos.mjs` sem identificador nenhum (leva mais de uma hora) e olhe os quadros de pelo menos um estilo de cada roteiro.

## O caminho até a tela de escolha

O estilo pronto no seu computador ainda não aparece para ninguém. A ordem é esta, e não se inverte:

1. **Os testes da tabela do [manter.md](manter.md)**, todos, e o teste de limpeza de quem mantém.
2. **O envio ao GitHub.** A partir daqui quem atualizar o pacote já tem o estilo.
3. **A cópia para a tela.** No repositório do site que hospeda a tela de escolha, o script `scripts/sincronizar-estudio.mjs` copia o catálogo e as demonstrações da versão que está no GitHub. Ele só copia o que foi publicado: a tela nunca mostra um estilo que o pacote público ainda não tem.
4. **A publicação do site.**

Quem usa a tela e ainda não atualizou o pacote recebe do Claude a frase de atualizar, com os dois passos.
