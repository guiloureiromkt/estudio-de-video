# Créditos e uso

## De onde veio cada estilo

### Os estilos da versão 2

Os estilos da versão 2 seguem formatos de vídeo curto que circulam em muitos perfis e ferramentas. Foram escritos do zero neste pacote, em código próprio, sem arquivo, texto ou imagem de terceiros. Os personagens e as figuras que aparecem neles são desenhados por código, nas cores do tema.

### Os moldes clássicos

Vários moldes foram inspirados em vídeos de criadores do Instagram e feitos do zero em código para estudar a técnica. O código é deste pacote; o crédito do estilo é de quem o criou.

| Molde | Referência |
|---|---|
| CaseCard (caso de uso) e o bloco CaseVoz | @claudeai |
| Explainer (explicador) | @thaleslaray |
| FakeUI (interface falsa) | @tudormorari.ai |
| SplitScreen (tela dividida) | @leobeckerdesign e @obrunookamoto |
| Bloco TextoAtras (texto atrás da pessoa) | @nekt.ai |
| Capa, Papercraft, Animacao, ReelMisto | criação própria |

**O que isso quer dizer para você:** use para aprender e no seu trabalho, inclusive em vídeos para clientes, misturando com o seu jeito e a sua marca. Não venda os moldes como produto seu, e não apresente o estilo de um criador como invenção sua. Crédito não é licença: se for usar um estilo muito colado à referência numa campanha grande, vale falar com quem o criou.

## Código de terceiros

- **skills/editar-video/** é o [video-use](https://github.com/browser-use/video-use), da Browser Use, licença MIT (o texto está em `skills/editar-video/LICENSE`). Mudança feita aqui: a transcrição roda na própria máquina, com o faster-whisper, em vez de exigir uma chave da ElevenLabs.
- **Inter** (`estudio/public/fontes/inter.woff2`), fonte de Rasmus Andersson e colaboradores, SIL Open Font License 1.1 (texto em `estudio/public/fontes/OFL.txt`). Livre para uso comercial.
- **Fraunces** (`estudio/public/fontes/serifa.woff2` e `serifa-italico.woff2`), fonte com serifa de Undercase Type e colaboradores, SIL Open Font License 1.1 (texto em `estudio/public/fontes/OFL-fraunces.txt`). Livre para uso comercial. Só os estilos com letra de revista usam; para trocar, ponha a sua fonte com esses dois nomes de arquivo.
- **Texturas** (`estudio/public/texturas/`: papel, figura, moeda e mancha): imagens em tons de cinza geradas por código próprio para este pacote, sem foto nem desenho de terceiros. Seguem a mesma licença dos moldes.
- **HyperFrames** (instalado pelo `npm ci`), da HeyGen, licença Apache 2.0 (<https://github.com/heygen-com/hyperframes>). É o que transforma a página animada de cada estilo em vídeo. Na primeira vez ele baixa um navegador para desenhar os quadros.
- **GSAP** (instalado pelo `npm ci`), da GreenSock, licença padrão sem custo, que permite uso comercial (<https://gsap.com/standard-license>). Cuida do movimento dos estilos. Conferido em 09/12/2026.
- **backgroundremover** (opcional, você instala se quiser), de Nader Mx, licença MIT, com modelos em Apache 2.0. Solta a pessoa do fundo da gravação nos dois estilos que trocam o fundo. Não vem dentro do pacote.
- **Remotion** (instalado pelo `npm ci`): gratuito para pessoa física e empresa de até 3 pessoas, com uso comercial ilimitado. Acima de 3 pessoas, a empresa precisa da licença paga (<https://www.remotion.dev/docs/license>). Conferido em 27/11/2026.
- **faster-whisper** (transcrição), MIT. O modelo Whisper é da OpenAI, licença MIT.

## Redistribuição

O repositório é público para quem quiser instalar e aprender. Os moldes não se vendem nem se reembalam como produto, pacote ou curso (ver `LICENSE`). O código de terceiros segue a licença de cada um, listada acima.
