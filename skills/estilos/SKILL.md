---
name: estilos
description: Faz um vídeo num dos estilos do estúdio, nos quatro formatos (9:16, 4:5, 1:1, 16:9), no tema da marca de quem pede. Recebe o pedido pronto da tela de escolha (texto que começa com "PEDIDO DO ESTÚDIO DE VÍDEO") e entrega o vídeo sem refazer pergunta respondida. Use quando a mensagem começar com "PEDIDO DO ESTÚDIO DE VÍDEO", ou quando pedirem "prepare o meu estúdio de vídeo", "atualize a minha pasta do estúdio de vídeo", "faz um vídeo no estilo X", "que estilos de vídeo eu tenho?", "mostra a galeria", "monta uma capa de reel", ou quando a pessoa quiser pintar os estilos com a marca dela. Também conduz os dez moldes clássicos em Remotion. Não gera imagem nem vídeo por IA: usa as gravações, telas e imagens da própria pessoa.
---

# Estilos de vídeo

Chame `$SKILL` o diretório deste arquivo e `$PACOTE` a raiz do plugin (`$SKILL/../..`). Nela ficam `estudio/` (o estúdio que a pessoa copia para a pasta de trabalho dela), `catalogo/` (a lista dos estilos e o formato do pedido) e `docs/` (as duas galerias).

O estúdio tem dois motores. Os **estilos** do catálogo são páginas animadas que o HyperFrames transforma em vídeo; cada um é um roteiro (o esqueleto: o que entra, quando e onde) vestido com uma pele (letra, forma, movimento). Os **moldes clássicos** são os dez da primeira versão, em Remotion. Os dois leem as cores do mesmo arquivo, `src/tema.ts`.

A **pasta de trabalho** é a cópia de `estudio/` dentro da pasta da pessoa. Nunca trabalhe dentro da pasta do plugin: ela é trocada a cada atualização.

## Passo 0 · Chegou um pedido pronto

Se a mensagem começa com `PEDIDO DO ESTÚDIO DE VÍDEO`, a pessoa já escolheu o estilo e respondeu as perguntas na tela. Não mostre galeria e não pergunte de novo o que está no pedido. Siga na ordem:

1. **Ache a pasta de trabalho**: a pasta `estudio/` (com `package.json` e `src/tema.ts`) na pasta atual, ou a própria pasta atual. Se não existe, prepare (Passo 2). Se existe e não tem `cenas/estilos.json`, atualize: `node "$PACOTE/estudio/cenas/atualizar-pasta.mjs" ./estudio`.
2. **Leia o pedido.** Salve o texto colado, sem mudar nada, em `out/pedido.txt` e rode, de dentro da pasta de trabalho, `node cenas/ler-pedido.mjs out/pedido.txt`. Ele devolve o estilo, o formato, as respostas, o roteiro, o `preparo` do roteiro e onde o vídeo sai. Se sair com erro, diga à pessoa a frase que ele imprimiu e pare. O caso mais comum é o pacote estar numa versão anterior à da tela: a frase traz os dois passos para atualizar.
3. **Preencha o `dados.json`** em `out/<id>-<formato>/dados.json`, seguindo o `preparo` palavra por palavra: ele diz o nome de cada campo e de onde tirar. Se o estilo usa gravação, confira que o arquivo está em `gravacoes/`, meça a duração (`ffprobe`) e transcreva com a skill `video:editar-video` (`helpers/transcribe.py`): os tempos de legenda, de item e de imagem saem da transcrição, nunca de chute. O que o pedido deixou como "automático" você escreve a partir da fala.
4. **Avise o tempo antes de renderizar.** Estilo sem gravação leva cerca de um minuto. Estilo com gravação leva de duas a sete vezes a duração dela: diga o número em minutos, para a pessoa não achar que travou.
5. **Monte**: `node cenas/montar.mjs <id> --formato <formato> --dados out/<id>-<formato>/dados.json --saida out/<id>-<formato>`. Saiu com 3: algum texto passou da borda, e a mensagem diz qual. Encurte aquele texto (avise a pessoa do que encurtou) e monte de novo. Saiu com 2: o pedido não pôde ser atendido, e a mensagem diz por quê.
6. **Renderize**, de dentro de `out/<id>-<formato>/`: `npx hyperframes render --quality looks -w 3 -o ../<id>-<formato>.mp4`. Um vídeo de cada vez.
7. **Mostre um quadro** antes de dizer que terminou: `ffmpeg -y -ss <quadro_de_conferencia> -i out/<id>-<formato>.mp4 -frames:v 1 out/conferir.png` e abra a imagem. Texto cortado, legenda em cima do rosto e cor errada só aparecem olhando.

## Passo 1 · Sem pedido: escolher olhando

Abra `$PACOTE/docs/estilos.md` e mostre os quadros do grupo que serve à pessoa (com gravação, lista, sem gravar). Não descreva de memória. Depois de ela escolher:

1. Leia as `perguntas` daquele estilo em `cenas/estilos.json` e faça só essas, com os limites que cada uma traz. Pergunte também o formato: 9:16 para Reels, Shorts e TikTok; 4:5 para o feed do Instagram; 1:1 para LinkedIn e X; 16:9 para YouTube.
2. Siga do item 3 do Passo 0. O `preparo` está no começo de `cenas/roteiros/<roteiro>.mjs`.

Se ela quiser um dos moldes da primeira versão (caso de uso, explicador, interface falsa, tela dividida, reel em blocos, capa, colagem de papel), vá para "Moldes clássicos".

## Passo 2 · Preparar a pasta de trabalho (uma vez)

Precisa de Node 22.19 ou mais novo (`node -v`) e de FFmpeg (`ffmpeg -version`). Se faltar um dos dois, ajude a pessoa a instalar antes de seguir.

```bash
cp -r "$PACOTE/estudio" ./estudio && (cd estudio && npm ci) && node "$PACOTE/estudio/cenas/atualizar-pasta.mjs" ./estudio
```

Antes de rodar, avise: a primeira vez baixa cerca de 300 MB (as bibliotecas e o navegador que desenha os vídeos), ocupa perto de 1 GB no disco e leva de 1 a 10 minutos. O último comando copia o catálogo para `cenas/estilos.json`, cria `gravacoes/` e `apoio/` e termina dizendo a versão do catálogo.

Quem já tinha a pasta da primeira versão não copia de novo: roda só o `atualizar-pasta.mjs`. Ele não muda `src/` (o tema e os moldes da pessoa), não sobrescreve nada em `public/` e não mexe em `out/`.

Se aparecer a mensagem `can be changed by another user account, so HyperFrames will not install or run code from it`, explique em português: o navegador não aceita ser instalado numa pasta que outra conta do computador pode alterar. Crie uma pasta só da pessoa (por exemplo `~/.estudio-de-video/navegador`, com `chmod 700`), rode de novo com `HYPERFRAMES_CACHE_DIR` apontando para ela e diga à pessoa para guardar essa variável no perfil do terminal dela.

## Passo 3 · Pintar com a marca (uma vez por marca)

Tudo o que é cor e fonte mora em `src/tema.ts`. Nenhum estilo e nenhum molde tem cor escrita dentro dele. Pergunte as cores da marca (ou peça o logo e tire as cores dele) e troque `MARCA`: o resto do arquivo (`RGB`, `ESCURO`, `CLARO`, `MOLDES`) sai dessas cores. Os estilos do catálogo leem `principal`, `secundaria`, `claro`, `escuro` e `cinza`, e a fonte de `FAMILIA`.

Para outra fonte: o `.woff2` em `public/fontes/`, as linhas de `loadFont` no fim do `tema.ts` e o nome dela em `FAMILIA` e em `LEGENDA.fonte`. A letra com serifa dos estilos de revista é `FAMILIA.serifa`, com os arquivos `public/fontes/serifa.woff2` e `serifa-italico.woff2`; num tema da primeira versão essa linha não existe, e os estilos usam a fonte do título até você acrescentar `serifa: "Fraunces"`.

Mostre o resultado antes de seguir: monte um estilo com o exemplo dele (`node cenas/montar.mjs so-letra --formato 9x16 --demo --saida out/teste`), renderize e abra um quadro.

## Moldes clássicos (Remotion)

Os dez moldes da primeira versão continuam na pasta de trabalho, em `src/`. A galeria deles é `$PACOTE/docs/galeria.md`, com as capturas em `docs/galeria/*.png` e o comando de cada um.

### Trocar a mídia de exemplo pela da pessoa

Cada molde lê os arquivos de `public/` e as props de demonstração (`src/<Molde>/demo.ts` ou o `defaultProps` em `src/Root.tsx`). Troque:

- **Tela ou página:** a captura vai em `public/` e o caminho em `media.src` (CaseCard) ou `top.src` (SplitScreen). Para capturar uma página inteira: `google-chrome --headless=new --screenshot=public/minha-pagina.png --window-size=1440,2500 --force-device-scale-factor=2 <endereço>`.
- **Vídeo de quem fala:** em `public/` e no `bottom.src` (SplitScreen) ou nos `clips` (Animacao).
- **Legenda palavra por palavra:** vem da transcrição. Use a skill `video:editar-video` (`helpers/transcribe.py`) e converta as palavras para `{ text, start, end }`.
- **Roteiro:** para escrever as cenas, a skill `short-video-scripter`, se estiver instalada.

O nome que aparece na abertura e no fechamento do reel em blocos fica em `src/Vinhetas.tsx` (`NOME_DA_MARCA`); o @ de cada vídeo vai no campo `handle` das props. `MOLDES`, no tema, guarda os detalhes de alguns moldes (o papel do Papercraft, a faixa do CaseCard, o cartão do Explicador). Duas exceções guardam o visual do criador de referência e não seguem o tema: a skin `"tudor"` do FakeUI e a skin `"neutro"` do SplitScreen. Para a marca, use `skin: "marca"` nos dois.

Para regerar a mídia de exemplo: `bash demo/gerar-demos.sh`.

### Ver e renderizar

- Para ajustar olhando: `npx remotion studio` abre o editor no navegador, com as props editáveis à direita.
- Para o arquivo final, use o comando da ficha do molde na galeria, por exemplo `npx remotion render src/index.ts SplitScreen-9x16 out/tela-dividida.mp4`. O vídeo sai em H.264, yuv420p, que toca em qualquer celular.
- Vídeos longos pesam na memória: renderize um de cada vez.

Antes de dizer que ficou pronto, tire um quadro do vídeo final e olhe (`ffmpeg -ss 3 -i out/<arquivo>.mp4 -frames:v 1 out/conferir.png`).

### Criar um molde próprio

Cor e fonte o tema resolve. O jeito próprio de um molde está no resto: como as coisas entram e saem, o ritmo dos cortes, o enquadramento, onde fica o texto. Ele se constrói em cima de um molde que já existe:

1. **Achar a referência.** Peça um vídeo que a pessoa admira, ou dois ou três dela mesma. Tire quadros (`ffmpeg -i ref.mp4 -vf fps=2 out/ref-%03d.png`) e descreva, olhando: fundo, onde fica o texto, tamanho da letra, como cada elemento entra, quanto dura cada cena. Meça; não chute.
2. **Escolher o molde mais perto** na galeria e copiar a pasta dele com um nome novo: `cp -r src/SplitScreen src/MeuEstilo`. Troque o nome do componente e registre uma `<Composition id="MeuEstilo-9x16" ...>` em `src/Root.tsx`, igual às que já estão lá.
3. **Mudar uma coisa de cada vez**, mostrando um quadro a cada mudança: primeiro o enquadramento, depois a entrada dos elementos (`spring` e `interpolate`), depois o ritmo. Cor nova entra no `tema.ts` (em `MOLDES`, com um nome), nunca escrita no molde. Para técnica de animação, use a skill `remotion-best-practices`, se estiver instalada.
4. **Conferir:** `bash "$PACOTE/testes/cores-fora-do-tema.sh" ./estudio` precisa passar (ele acha cor escrita fora do tema), e um quadro do vídeo final precisa ser olhado.
5. **Guardar na galeria da pessoa:** uma pasta `galeria/` no projeto dela, com o quadro (`MeuEstilo-9x16.png`) e uma ficha no formato de `$PACOTE/docs/galeria.md`. Na pasta do plugin não, porque ela é trocada a cada atualização. Se o molde veio de um criador, anote o nome dele na ficha.

Para acrescentar um estilo ao catálogo (e não um molde em Remotion), o caminho está em `$PACOTE/docs/novo-estilo.md`.

## Regras

- O vídeo, a gravação e as imagens da pessoa não saem do computador dela. Não envie arquivo dela para serviço nenhum.
- Só entram no vídeo arquivos de `gravacoes/` e de `apoio/` da pasta de trabalho. Um pedido que aponte para outro lugar é recusado pelo montador; não contorne.
- Os moldes clássicos foram aprendidos de criadores (créditos em `CREDITOS.md`). Use para aprender e no seu trabalho; não revenda estilos nem moldes como seus.
- Não gere rosto, voz ou pessoa por IA para se passar por alguém real.
- Remotion é gratuito para pessoa física e empresa de até 3 pessoas; acima disso precisa de licença (remotion.dev/license).
