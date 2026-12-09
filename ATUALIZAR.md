# Como atualizar para a versão 2

Para quem já usava a primeira versão do estúdio, a dos dez moldes. Quem está instalando agora segue o [README.md](README.md) e pode ignorar este arquivo.

## O que muda

- **Entram os estilos do catálogo**: mais de 50, cada um em quatro formatos. Veja em [docs/estilos.md](docs/estilos.md).
- **Os seus dez moldes continuam.** Nada do que você fez em `src/` é tocado: o seu tema, os seus moldes próprios e as suas props ficam como estão.
- **As suas cores valem para os estilos novos.** Eles leem o mesmo `src/tema.ts`.
- **Precisa do Node 22.19 ou mais novo.** A primeira versão rodava com o 20. Confira com `node -v`; se o número for menor, baixe a versão atual em [nodejs.org](https://nodejs.org). O FFmpeg você já tem, se editava vídeo com o pacote (`ffmpeg -version`).

## Os dois passos

1. No terminal, atualize o pacote (é uma linha só) e depois feche e abra o Claude Code:

   ```bash
   claude plugin marketplace update estudio-de-video && claude plugin update video@estudio-de-video
   ```

2. Abra o Claude Code na pasta onde está a sua pasta `estudio/` e peça: *atualize a minha pasta do estúdio de vídeo*.

O segundo passo baixa cerca de 250 MB (duas bibliotecas e o navegador que desenha os vídeos), ocupa uns 600 MB a mais no disco e leva de 1 a 10 minutos. No fim, o Claude diz a versão do catálogo que ficou na sua pasta.

## O que o segundo passo faz na sua pasta

- Copia a pasta `cenas/`, que é o motor dos estilos novos, com o catálogo dentro.
- Acrescenta `hyperframes` e `gsap` ao seu `package.json`.
- Cria `gravacoes/` (onde entra a sua gravação) e `apoio/` (onde entram as suas imagens).
- Põe em `public/` as texturas, a letra com serifa e a mídia de exemplo que os estilos usam. Só entra arquivo que ainda não existe; um arquivo seu com o mesmo nome fica como está.

Ele não muda nada em `src/`, não apaga nem sobrescreve nada em `public/` e não mexe em `out/`.

## Um detalhe do tema

Alguns estilos usam uma letra com serifa, de revista. O tema da primeira versão não tem essa linha, e nesses estilos entra a fonte do título no lugar. Para ligar a serifa, abra `src/tema.ts` e troque a linha de `FAMILIA` por:

```ts
const FAMILIA = { titulo: "Inter", corpo: "Inter", serifa: "Fraunces" };
```

Se você já trocou a fonte do título, mantenha a sua e acrescente só o `serifa: "Fraunces"`.

## Se precisar voltar

A primeira versão fica guardada no repositório com a marca `v1.2.0`. Para usar essa, peça ao Claude: *instale o estúdio de vídeo pela marca v1.2.0*. Ele baixa o repositório nessa marca para uma pasta e instala a partir dela (`claude plugin marketplace add <pasta>`). A sua pasta de trabalho continua funcionando com os moldes; a pasta `cenas/` só fica sem uso.
