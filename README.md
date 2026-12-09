# Estúdio de vídeo

Um pacote de skills do Claude Code para fazer vídeo só com o Claude e a sua máquina, sem gerador pago de imagem, vídeo ou voz. Você escolhe um estilo, responde três ou quatro perguntas e o Claude monta o vídeo com a sua gravação, as suas imagens e as cores da sua marca. São três skills:

- **`video:estilos`**: mais de 50 estilos de vídeo curto, cada um nos quatro formatos (9:16, 4:5, 1:1 e 16:9). Tem estilo com você falando para a câmera, estilo de lista e estilo que não pede gravação nenhuma, só as suas frases. Vêm num tema neutro que você pinta com a sua marca trocando um arquivo. Os dez moldes da primeira versão continuam aqui.
- **`video:editar-video`**: edita vídeo conversando. Corta pausas e tomadas ruins, legenda palavra por palavra e acerta a cor. A transcrição roda no seu computador.
- **`video:extrair-gravacao`**: transcreve uma gravação longa (aula, live, reunião), com o tempo de cada trecho, e garimpa posts e cortes só com o que foi dito de verdade.

## Veja os estilos antes de instalar

- **[Os estilos](docs/estilos.md)**: um quadro de cada um, com o que ele mostra.
- **[Os moldes clássicos](docs/galeria.md)**: os dez da primeira versão, feitos em Remotion (vídeo escrito em código React).

Já tem a primeira versão instalada? Vá direto para o [ATUALIZAR.md](ATUALIZAR.md).

## Instalar do zero

Siga na ordem. Cada passo diz como conferir se deu certo.

1. **Claude Code.** É o programa onde você conversa com o Claude e ele mexe nos arquivos do seu computador. Pode ser o aplicativo ou o do terminal. Para conferir no terminal: `claude --version`.
2. **Node 22.19 ou mais novo.** É o que roda os estilos. Baixe a versão atual em [nodejs.org](https://nodejs.org) e instale. Para conferir: `node -v` precisa mostrar `v22.19` ou um número maior.
3. **FFmpeg.** É o que corta, junta e converte vídeo. No Mac: `brew install ffmpeg`. No Windows: `winget install ffmpeg`. No Ubuntu: `sudo apt install ffmpeg`. Para conferir: `ffmpeg -version`.
4. **O pacote.** Dentro do Claude Code, na linha onde você conversa com ele, digite um comando de cada vez:

   ```
   /plugin marketplace add guiloureiromkt/estudio-de-video
   /plugin install video@estudio-de-video
   ```

   No fim, a mensagem tem que dizer `Successfully installed plugin: video@estudio-de-video`. Feche e abra o Claude Code.
5. **A sua pasta de trabalho.** Abra o Claude Code na pasta onde você quer guardar os seus vídeos e peça: *prepare o meu estúdio de vídeo*. Ele copia o estúdio para uma pasta `estudio/`, instala o que falta e baixa o navegador que desenha os vídeos. **Essa primeira vez baixa cerca de 300 MB, ocupa perto de 1 GB no disco e leva de 1 a 10 minutos**, conforme a sua internet. Só acontece uma vez.
6. **As cores da sua marca.** Peça: *pinta o estúdio com as cores da minha marca*. Muda um arquivo só, `estudio/src/tema.ts`, e vale para todos os estilos.

Se preferir o terminal ao passo 4, numa linha só:

```bash
claude plugin marketplace add guiloureiromkt/estudio-de-video && claude plugin install video@estudio-de-video
```

⚠️ **Não misture os dois.** Comando que começa com barra (`/plugin`) só funciona dentro do Claude Code.

## Fazer um vídeo

1. Ponha a sua gravação na pasta `estudio/gravacoes/` e as imagens que quer mostrar em `estudio/apoio/`. Os arquivos não saem do seu computador.
2. Escolha o estilo. Se você recebeu o endereço da tela de escolha, é lá: você escolhe olhando, responde as perguntas e copia o pedido pronto. Sem a tela, peça ao Claude *que estilos de vídeo eu tenho?* e ele mostra a galeria e faz as mesmas perguntas.
3. Cole o pedido no Claude Code, aberto na sua pasta de trabalho. Ele avisa quanto deve demorar, monta, renderiza e mostra um quadro do resultado. O vídeo sai em `estudio/out/`.

Estilo com gravação demora de duas a sete vezes a duração dela. Um vídeo de 60 segundos pode levar 7 minutos, e o computador não travou.

O formato do pedido está explicado em [catalogo/pedido.md](catalogo/pedido.md), para quem quiser escrever um à mão.

## O que mais dá para instalar

Os estilos funcionam sem nada desta tabela.

| O quê | Para quê | Como conferir |
|---|---|---|
| Python 3.10 ou mais novo | a transcrição (legenda no tempo da fala, edição conversando) | `python3 --version` |
| uv | instalar a parte de Python em segundos | `uv --version` (se faltar: `curl -LsSf https://astral.sh/uv/install.sh \| sh`) |
| Google Chrome ou Chromium | capturar uma página inteira para os moldes de tela | `google-chrome --version` |
| backgroundremover | soltar você do fundo da gravação, nos dois estilos que trocam o fundo. Sem ele, você aparece numa moldura | `backgroundremover --help` (se faltar: `pip install backgroundremover`) |

Na primeira vez que você pedir uma transcrição, o Claude cria o ambiente de Python em `~/.local/share/editar-video/` (uns 2 minutos e uns 500 MB com o modelo). Sem placa de vídeo NVIDIA, a transcrição roda no processador: 30 segundos de fala levam uns 11 segundos.

### Três skills de outros autores que combinam com estas

Não vêm dentro do pacote: cada uma é instalada da fonte, para você receber as atualizações de quem as mantém. No terminal:

```bash
npx skills add remotion-dev/skills
npx skills add diffusionstudio/lottie
npx skills add aaron-he-zhu/aaron-marketing-skills
```

- **remotion-dev/skills**: as boas práticas do Remotion, do próprio time do Remotion. Ajuda o Claude a criar um molde novo.
- **diffusionstudio/lottie**: animações Lottie (ícones e vinhetas animados, leves) a partir de texto.
- **aaron-he-zhu/aaron-marketing-skills**: entre outras, a `short-video-scripter`, que escreve roteiro de vídeo curto.

## Se der erro

- **`/plugin marketplace add` falha ao baixar** (*"Failed to clone"*): confira a internet e o endereço `guiloureiromkt/estudio-de-video`, e tente de novo. Não precisa de login no GitHub.
- **O Claude diz que não conhece o estilo do pedido:** o seu pacote está numa versão anterior à da tela. Rode `claude plugin marketplace update estudio-de-video && claude plugin update video@estudio-de-video` no terminal, feche e abra o Claude Code e peça ao Claude *atualize a minha pasta do estúdio de vídeo*.
- **Aparece uma mensagem em inglês com `can be changed by another user account`:** o navegador que desenha os vídeos não aceita ser instalado numa pasta que outra conta do computador pode alterar. Acontece em computador compartilhado. Peça ao Claude para resolver; ele aponta o navegador para uma pasta só sua.
- **O render parece parado:** vídeo com gravação demora mesmo (veja acima). Se fechar sozinho, renderize um vídeo de cada vez e feche outros programas pesados.
- **`ensurepip is not available`** ao criar o ambiente de Python: falta o pacote `python3-venv` do Ubuntu. Use o `uv` (tabela acima).
- **A transcrição está lenta:** é o processador trabalhando. Para um vídeo de 10 minutos, conte uns 4 minutos.

## Uso

Use para aprender e no seu trabalho, inclusive para clientes. Os estilos e os moldes não se vendem nem se reembalam como produto ou curso (ver [LICENSE](LICENSE)). De onde veio cada parte está no [CREDITOS.md](CREDITOS.md).

Para quem mantém o pacote: [docs/manter.md](docs/manter.md) e, para acrescentar um estilo, [docs/novo-estilo.md](docs/novo-estilo.md).
