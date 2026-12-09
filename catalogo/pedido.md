# O pedido

O pedido é o texto que você cola no Claude para ele fazer o seu vídeo. Ele diz qual estilo você escolheu, em que formato o vídeo sai e o que você respondeu às perguntas daquele estilo. Quem monta o pedido é a tela de escolha; você só copia e cola.

Este arquivo explica o formato, para quem quiser escrever um pedido à mão ou entender o que colou.

## Um exemplo

```
PEDIDO DO ESTÚDIO DE VÍDEO · catálogo 2.0.0-a
Estilo: lista-na-fala
Formato: 4x5
Gravação: gravacoes/minha fala.mp4
Título: automático
Itens:
  - Abrir com oi
  - Texto pequeno
  - Câmera parada
Legenda: com legenda

Faça este vídeo com a skill video:estilos, seguindo o estilo pelo identificador acima.
A gravação está na pasta gravacoes/ desta pasta de trabalho. Não pergunte de novo o que já está respondido aqui.
Entregue em out/lista-na-fala-4x5.mp4 e me mostre um quadro do resultado antes de dizer que terminou.
```

A primeira linha traz a versão do catálogo. Depois vêm o estilo, o formato (`9x16`, `4x5`, `1x1` ou `16x9`) e as respostas. Uma linha em branco separa as respostas das três frases finais, que dizem ao Claude como trabalhar.

## As quatro regras

1. Cada pergunta respondida ocupa uma linha, na ordem em que o catálogo lista as perguntas do estilo.
2. Pergunta de várias linhas vira uma lista: o rótulo sozinho, e cada linha embaixo, com dois espaços e um traço.
3. Pergunta opcional sem resposta não aparece.
4. Nenhuma linha fica com o valor vazio.

O pedido só fala do que você respondeu. O resto o Claude tira da gravação, seguindo o preparo do roteiro: se você deixou os itens em branco, ele escolhe os pontos na sua fala; se o título está como "automático", ele escreve um.

## Onde ficam os arquivos

O vídeo não sai do seu computador. A gravação fica na pasta `gravacoes/` da sua pasta de trabalho, e as imagens de apoio, na pasta `apoio/`. O pedido leva só o nome do arquivo. Um pedido que aponte para um arquivo de fora dessas pastas é recusado.

## Versão do catálogo e versão do pedido

O primeiro número da versão do catálogo é a versão do formato do pedido.

- Estilo novo, ou pergunta nova de um tipo que já existe, sobe o segundo número. Uma instalação mais antiga só precisa atualizar se o estilo pedido ainda não estiver nela.
- Tipo de pergunta novo, ou mudança no texto do pedido, sobe o primeiro número. Nesse caso o Claude recusa um pedido de número maior que o da sua pasta e diz para atualizar o pacote.

Para atualizar: rode `claude plugin marketplace update estudio-de-video && claude plugin update video@estudio-de-video` no terminal, feche e abra o Claude Code e peça a ele *atualize a minha pasta do estúdio de vídeo*. O passo a passo está no [ATUALIZAR.md](../ATUALIZAR.md).

## Os quatro tipos de pergunta

| Tipo | O que você responde | Como aparece no pedido |
|---|---|---|
| arquivo | o nome de um arquivo que já está na pasta | `Gravação: gravacoes/nome.mp4` |
| texto | uma linha | `Chamada final: Comente LISTA` |
| linhas | várias linhas, uma por linha | o rótulo e a lista com traço |
| escolha | uma das opções, ou um texto seu quando o estilo aceita | `Título: automático` |
